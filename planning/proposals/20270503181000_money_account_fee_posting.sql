-- HELD150. Independent P20 source, operation, money and journal proof.
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.money_account_fee_source_sha(fee crest.money_account_fees,economic jsonb,evidence jsonb,reason text) RETURNS text LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on SET timezone='UTC' SET datestyle='ISO, YMD' SET extra_float_digits=3 AS $sha$
 SELECT encode(sha256(convert_to(jsonb_build_array('crest.money-account-fee-source.v1',to_jsonb($1),to_jsonb(v),to_jsonb(m),to_jsonb(x),$2,$3,$4)::text,'UTF8')),'hex')
 FROM crest.money_channel_versions v,crest.account_mapping_versions m,crest.external_money_evidence x
 WHERE(v.business_id,v.id)=(fee.business_id,fee.channel_version_id) AND(m.business_id,m.id)=(fee.business_id,fee.fee_mapping_id) AND(x.business_id,x.id)=(fee.business_id,fee.debit_evidence_id);
$sha$;
CREATE FUNCTION crest_private.money_account_fee_body(fee crest.money_account_fees) RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $body$
 SELECT jsonb_build_object('feeId',fee.id,'componentId',c.id,'actualOn',fee.actual_on,'channelId',v.channel_id,'channelVersion',v.version::text,'cents',fee.cents::text,'economicFee',crest_private.fee_component_receipt(c)->'economicFee','debitEvidence',jsonb_build_object('namespace',x.id_namespace,'id',x.external_id,'rawReference',x.raw_reference,'confirmation',fee.debit_confirmation),'feeEvidence',jsonb_build_object('reference',c.evidence_reference,'sha256',c.evidence_sha256),'reason',c.reason)
 FROM crest.fee_components c,crest.money_channel_versions v,crest.external_money_evidence x
 WHERE(c.business_id,c.id)=(fee.business_id,fee.fee_component_id) AND(v.business_id,v.id)=(fee.business_id,fee.channel_version_id) AND(x.business_id,x.id)=(fee.business_id,fee.debit_evidence_id);
$body$;
CREATE FUNCTION crest_private.money_account_fee_receipt(fee crest.money_account_fees) RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $receipt$
 SELECT jsonb_build_object('schemaVersion',1,'businessId',fee.business_id,'feeId',fee.id,'componentId',c.id,'operationId',fee.operation_id,'eventId',e.id,'actualOn',fee.actual_on,'channelId',v.channel_id,'channelVersion',v.version::text,'cents',fee.cents::text,'sourceSha256',c.source_sha256,'economicFee',crest_private.fee_component_receipt(c)->'economicFee','feeEvidence',jsonb_build_object('reference',c.evidence_reference,'sha256',c.evidence_sha256),'reason',c.reason)
 FROM crest.fee_components c,crest.money_channel_versions v,crest.financial_events e
 WHERE(c.business_id,c.id)=(fee.business_id,fee.fee_component_id) AND(v.business_id,v.id)=(fee.business_id,fee.channel_version_id) AND(e.business_id,e.money_account_fee_id)=(fee.business_id,fee.id);
$receipt$;
REVOKE ALL ON FUNCTION crest_private.money_account_fee_source_sha(crest.money_account_fees,jsonb,jsonb,text),crest_private.money_account_fee_body(crest.money_account_fees),crest_private.money_account_fee_receipt(crest.money_account_fees) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.money_account_fee_source_sha(crest.money_account_fees,jsonb,jsonb,text),crest_private.money_account_fee_receipt(crest.money_account_fees) TO crest_finance_account_owner;
CREATE FUNCTION crest_private.has_unattributed_embedded_fees(business uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $coverage$
 SELECT EXISTS(SELECT FROM crest.journal_lines l JOIN crest.journal_entries j ON(j.business_id,j.id)=(l.business_id,l.entry_id) JOIN crest.financial_events e ON(e.business_id,e.id)=(j.business_id,j.event_id) JOIN crest.account_mapping_versions m ON(m.business_id,m.id)=(l.business_id,l.fixed_mapping_id)
 WHERE l.business_id=$1 AND e.template<>'P20' AND m.purpose='fee' AND l.debit_cents>0 AND l.credit_cents=0 AND l.debit_cents::numeric<>(SELECT coalesce(sum(c.cents::numeric),0) FROM crest.fee_components c WHERE(c.business_id,c.journal_line_id,c.mode)=(l.business_id,l.id,'embedded')));
$coverage$;
REVOKE ALL ON FUNCTION crest_private.has_unattributed_embedded_fees(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.has_unattributed_embedded_fees(uuid) TO crest_finance_account_owner;
CREATE FUNCTION crest_private.verify_money_account_fee(business uuid,event uuid) RETURNS void LANGUAGE plpgsql SET search_path=pg_catalog,pg_temp SET row_security=on AS $verify$
DECLARE e crest.financial_events;f crest.money_account_fees;c crest.fee_components;v crest.money_channel_versions;m crest.account_mapping_versions;x crest.external_money_evidence;g crest.atomic_finance_groups;o record;journal uuid;movement uuid;body jsonb;receipt jsonb;
BEGIN
 SELECT * INTO STRICT e FROM crest.financial_events WHERE(business_id,id)=(business,event);
 SELECT * INTO STRICT f FROM crest.money_account_fees WHERE(business_id,id)=(business,e.money_account_fee_id);
 SELECT * INTO STRICT c FROM crest.fee_components WHERE(business_id,id)=(business,f.fee_component_id);
 SELECT * INTO STRICT v FROM crest.money_channel_versions WHERE(business_id,id)=(business,f.channel_version_id);
 SELECT * INTO STRICT m FROM crest.account_mapping_versions WHERE(business_id,id)=(business,f.fee_mapping_id);
 SELECT * INTO STRICT x FROM crest.external_money_evidence WHERE(business_id,id)=(business,f.debit_evidence_id);
 SELECT * INTO STRICT g FROM crest.atomic_finance_groups WHERE(business_id,id)=(business,e.group_id);
 SELECT id,business_id,operation_id,actor_id,command_type,schema_version,recovery_epoch,payload_hash,state,result_schema_version,result INTO STRICT o FROM crest_private.operations WHERE(business_id,operation_id)=(business,f.operation_id);
 SELECT id INTO journal FROM crest.journal_entries WHERE(business_id,event_id)=(business,event) AND entry_sequence=1;
 SELECT id INTO movement FROM crest.money_movements WHERE(business_id,event_id)=(business,event);
 body:=crest_private.money_account_fee_body(f);receipt:=crest_private.money_account_fee_receipt(f);
 IF(e.template,e.template_version,e.event_sequence,e.effective_on) IS DISTINCT FROM('P20',1,1,f.actual_on)
 OR e.posted_at<f.created_at OR f.actual_on>(e.posted_at AT TIME ZONE e.time_zone)::date
 OR(c.mode,c.event_id,c.cents,c.operation_id,c.created_by) IS DISTINCT FROM('standalone',e.id,f.cents,f.operation_id,f.created_by)
 OR(c.provider_namespace,c.economic_account_id) IS DISTINCT FROM(v.provider_namespace,v.account_id)
 OR c.source_sha256 IS DISTINCT FROM crest_private.money_account_fee_source_sha(f,body->'economicFee',body->'feeEvidence',c.reason)
 OR(v.kind NOT IN('bank','wallet') OR v.ownership_scope<>'dedicated_business')
 OR v.id IS DISTINCT FROM crest_private.direct_receipt_channel(business,v.channel_id,f.actual_on,e.time_zone)
 OR m.id IS DISTINCT FROM crest_private.business_transfer_mapping(business,'fee',f.actual_on) OR m.account_id=v.account_id
 OR(x.provider_namespace,x.external_account_id,x.normalization_rule,x.confirmed_on,x.signed_cents,x.currency) IS DISTINCT FROM(v.provider_namespace,v.account_id,'exact_case_v1',f.actual_on,-f.cents,'USD')
 OR(g.operation_id,g.created_by,g.recovery_epoch) IS DISTINCT FROM(f.operation_id,f.created_by,o.recovery_epoch)
 OR o.command_type<>'finance.money_account_fee.record' OR o.actor_id<>f.created_by OR o.state<>'committed' OR o.result_schema_version<>1 OR o.result IS DISTINCT FROM receipt
 OR o.payload_hash IS DISTINCT FROM encode(sha256(convert_to(jsonb_build_array('finance.money_account_fee.record',1,business,f.created_by,o.recovery_epoch,body)::text,'UTF8')),'hex')
 OR journal IS NULL OR(SELECT count(*) FROM crest.journal_entries WHERE(business_id,event_id)=(business,event))<>1
 OR movement IS NULL OR(SELECT count(*) FROM crest.money_movements WHERE(business_id,event_id)=(business,event))<>1
 OR NOT EXISTS(SELECT FROM crest.money_movements mm WHERE(mm.business_id,mm.id,mm.event_id,mm.account_id,mm.evidence_id,mm.signed_cents,mm.money_account_fee_id)=(business,movement,event,v.account_id,x.id,-f.cents,f.id))
 OR(SELECT count(*) FROM crest_private.audit_events a WHERE(a.business_id,a.operation_id,a.actor_id)=(business,f.operation_id,f.created_by) AND a.entity_kind='money_account_fees' AND a.entity_id=f.id AND a.entity_version=1 AND a.action='record' AND a.reason=c.reason AND a.delta=jsonb_build_object('schemaVersion',1,'before',NULL,'after',receipt))<>1
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='MONEY_ACCOUNT_FEE_SOURCE_REQUIRED';END IF;
 IF NOT EXISTS(SELECT FROM crest.accounting_periods p WHERE(p.business_id,p.id)=(business,e.period_id) AND p.time_zone=e.time_zone AND f.actual_on BETWEEN p.starts_on AND p.through_on AND e.period_generation%2=0 AND e.period_generation=coalesce((SELECT max(k.generation) FROM crest.accounting_period_locks k WHERE(k.business_id,k.period_id)=(p.business_id,p.id)),0))
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='MONEY_ACCOUNT_FEE_PERIOD_REQUIRED';END IF;
 IF EXISTS(WITH expected(account_id,purpose,debit_cents,credit_cents,fixed_mapping_id,money_movement_id,money_account_fee_id) AS(
 SELECT v.account_id,'money_account_fee_money'::text,0::bigint,f.cents,NULL::uuid,movement,f.id
 UNION ALL SELECT m.account_id,'money_account_fee_expense',f.cents,0,m.id,NULL,f.id),actual AS(SELECT account_id,purpose,debit_cents,credit_cents,fixed_mapping_id,money_movement_id,money_account_fee_id FROM crest.journal_lines WHERE(business_id,entry_id)=(business,journal))
 (SELECT * FROM expected EXCEPT ALL SELECT * FROM actual) UNION ALL(SELECT * FROM actual EXCEPT ALL SELECT * FROM expected))
 OR NOT EXISTS(SELECT FROM crest.journal_lines l WHERE(l.business_id,l.id,l.entry_id,l.account_id)=(business,c.journal_line_id,journal,m.account_id) AND l.purpose='money_account_fee_expense')
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='MONEY_ACCOUNT_FEE_JOURNAL_REQUIRED';END IF;
END $verify$;
REVOKE ALL ON FUNCTION crest_private.verify_money_account_fee(uuid,uuid) FROM PUBLIC;
CREATE FUNCTION crest_private.verify_money_account_fee_row() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $row$
DECLARE event uuid;BEGIN SELECT id INTO STRICT event FROM crest.financial_events WHERE(business_id,money_account_fee_id)=(NEW.business_id,NEW.id);PERFORM crest_private.verify_money_account_fee(NEW.business_id,event);RETURN NULL;END $row$;
CREATE FUNCTION crest_private.require_money_account_fee_row_owner() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $owner$
DECLARE expected uuid;BEGIN
 IF TG_TABLE_NAME='money_movements' THEN SELECT money_account_fee_id INTO expected FROM crest.financial_events WHERE(business_id,id)=(NEW.business_id,NEW.event_id);
 ELSE SELECT e.money_account_fee_id INTO expected FROM crest.journal_entries j JOIN crest.financial_events e ON(e.business_id,e.id)=(j.business_id,j.event_id) WHERE(j.business_id,j.id)=(NEW.business_id,NEW.entry_id);END IF;
 IF NEW.money_account_fee_id IS DISTINCT FROM expected THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='MONEY_ACCOUNT_FEE_ROW_OWNER_REQUIRED';END IF;RETURN NEW;END $owner$;
REVOKE ALL ON FUNCTION crest_private.verify_money_account_fee_row(),crest_private.require_money_account_fee_row_owner() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.verify_money_account_fee_row(),crest_private.require_money_account_fee_row_owner() TO crest_schema_owner;
DO $dispatch$ DECLARE definition text;BEGIN
 SELECT pg_get_functiondef('crest_private.verify_finance_event_posting(uuid,uuid)'::regprocedure) INTO definition;
 IF encode(sha256(convert_to(definition,'UTF8')),'hex')<>'0bdf6eef30d1131d57f271167bd32d0dfa622b526f3d1a58fcd5a685132ebb2d' THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='MONEY_ACCOUNT_FEE_DISPATCH_BASELINE_REQUIRED';END IF;
 EXECUTE replace(definition,' -- BEGIN OPENING DISPATCH',E' IF saved.money_account_fee_id IS NOT NULL THEN\n  PERFORM crest_private.verify_money_account_fee(saved.business_id,saved.id);RETURN;\n END IF;\n -- BEGIN OPENING DISPATCH');
END $dispatch$;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
SET LOCAL ROLE crest_schema_owner;
CREATE CONSTRAINT TRIGGER money_account_fee_source_posted AFTER INSERT ON crest.money_account_fees DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION crest_private.verify_money_account_fee_row();
CREATE TRIGGER money_account_fee_row_owner BEFORE INSERT ON crest.money_movements FOR EACH ROW EXECUTE FUNCTION crest_private.require_money_account_fee_row_owner();
CREATE TRIGGER money_account_fee_row_owner BEFORE INSERT ON crest.journal_lines FOR EACH ROW EXECUTE FUNCTION crest_private.require_money_account_fee_row_owner();
RESET ROLE;
