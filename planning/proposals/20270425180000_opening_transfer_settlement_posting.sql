-- Held148 atomic P18 settlement of an already posted P27 transit component.
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
CREATE FUNCTION crest_private.opening_transfer_receipt(s crest.opening_transfer_settlements)
RETURNS jsonb LANGUAGE sql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on AS $receipt$
 SELECT jsonb_build_object('schemaVersion',1,'businessId',s.business_id,'openingCutoverId',c.cutover_id,
 'componentId',s.component_id,'settlementId',s.id,'operationId',s.operation_id,'kind',s.kind,'actualOn',s.actual_on,
 'grossCents',s.gross_cents::text,'netCents',s.net_cents::text,'feeState',s.fee_state,'feeCents',s.fee_cents::text,'eventId',e.id,
 'remainingTransitCents',(c.debit_cents::numeric-c.credit_cents::numeric-coalesce((SELECT sum(x.gross_cents::numeric)
 FROM crest.opening_transfer_settlements x JOIN crest.financial_events xe ON(xe.business_id,xe.opening_transfer_settlement_id)=(x.business_id,x.id)
 JOIN crest.atomic_finance_groups xg ON(xg.business_id,xg.id)=(xe.business_id,xe.group_id)
 WHERE(x.business_id,x.component_id)=(s.business_id,s.component_id) AND xg.commit_sequence<=g.commit_sequence),0))::text)
 FROM crest.opening_posted_components c JOIN crest.financial_events e ON(e.business_id,e.opening_transfer_settlement_id)=(s.business_id,s.id)
 JOIN crest.atomic_finance_groups g ON(g.business_id,g.id)=(e.business_id,e.group_id) WHERE(c.business_id,c.id)=(s.business_id,s.component_id);
$receipt$;
CREATE FUNCTION crest_private.opening_transfer_body(s crest.opening_transfer_settlements)
RETURNS jsonb LANGUAGE sql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on AS $body$
 SELECT jsonb_build_object('settlementId',s.id,'componentId',s.component_id,'kind',s.kind,'actualOn',s.actual_on,
 'targetChannelId',v.channel_id,'targetVersion',v.version::text,'expectedRemainingCents',s.expected_remaining_cents::text,
 'grossCents',s.gross_cents::text,'netCents',s.net_cents::text,'feeState',s.fee_state,'feeCents',s.fee_cents::text,'feeConfirmation',s.fee_confirmation,
 'inflowEvidence',CASE WHEN x.id IS NULL THEN 'null'::jsonb ELSE jsonb_build_object('namespace',x.id_namespace,'id',x.external_id,'rawReference',x.raw_reference,'confirmation',s.inflow_confirmation) END,
 'settlementEvidence',jsonb_build_object('reference',s.settlement_reference,'sha256',s.settlement_sha256),'reason',s.reason)
 FROM crest.money_channel_versions v LEFT JOIN crest.external_money_evidence x ON(x.business_id,x.id)=(s.business_id,s.inflow_evidence_id)
 WHERE(v.business_id,v.id)=(s.business_id,s.target_version_id);
$body$;
REVOKE ALL ON FUNCTION crest_private.opening_transfer_receipt(crest.opening_transfer_settlements),crest_private.opening_transfer_body(crest.opening_transfer_settlements) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.opening_transfer_receipt(crest.opening_transfer_settlements),crest_private.opening_transfer_body(crest.opening_transfer_settlements) TO crest_finance_account_owner,crest_finance_integrity_owner;
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.verify_opening_transfer_settlement(business uuid,event uuid)
RETURNS void LANGUAGE plpgsql SET search_path=pg_catalog,pg_temp SET row_security=on AS $verify$
DECLARE e crest.financial_events;s crest.opening_transfer_settlements;c crest.opening_posted_components;cutover crest.opening_cutovers;
 target crest.money_channel_versions;fee crest.account_mapping_versions;entry uuid;receipt jsonb;prior numeric;total numeric;amount numeric;
BEGIN
 SELECT * INTO STRICT e FROM crest.financial_events WHERE(business_id,id)=(business,event);
 SELECT * INTO STRICT s FROM crest.opening_transfer_settlements WHERE(business_id,id)=(business,e.opening_transfer_settlement_id);
 SELECT * INTO STRICT c FROM crest.opening_posted_components WHERE(business_id,id)=(business,s.component_id);
 SELECT * INTO STRICT cutover FROM crest.opening_cutovers WHERE(business_id,id)=(business,c.cutover_id);
 SELECT * INTO target FROM crest.money_channel_versions WHERE(business_id,id)=(business,s.target_version_id);
 SELECT * INTO fee FROM crest.account_mapping_versions WHERE(business_id,id)=(business,s.fee_mapping_id);
 SELECT id INTO entry FROM crest.journal_entries WHERE(business_id,event_id)=(business,event) AND entry_sequence=1;
 amount:=c.debit_cents::numeric-c.credit_cents::numeric;
 SELECT coalesce(sum(x.gross_cents::numeric),0) INTO total FROM crest.opening_transfer_settlements x WHERE(x.business_id,x.component_id)=(business,c.id);
 SELECT coalesce(sum(x.gross_cents::numeric),0) INTO prior FROM crest.opening_transfer_settlements x
 JOIN crest.financial_events xe ON(xe.business_id,xe.opening_transfer_settlement_id)=(x.business_id,x.id)
 JOIN crest.atomic_finance_groups xg ON(xg.business_id,xg.id)=(xe.business_id,xe.group_id)
 JOIN crest.atomic_finance_groups g ON(g.business_id,g.id)=(e.business_id,e.group_id)
 WHERE(x.business_id,x.component_id)=(business,c.id) AND xg.commit_sequence<g.commit_sequence;
 receipt:=crest_private.opening_transfer_receipt(s);
 IF c.source_kind<>'transfer_transit' OR c.debit_cents<=0 OR c.credit_cents<>0 OR total>amount OR s.expected_remaining_cents::numeric<>amount-prior
 OR(SELECT count(*) FROM crest.opening_transfer_settlements x WHERE(x.business_id,x.component_id)=(business,c.id))>10000
 OR s.actual_on<cutover.cutover_on OR s.created_at<cutover.posted_at OR e.time_zone<>cutover.time_zone
 OR(e.template,e.template_version,e.event_sequence,e.effective_on) IS DISTINCT FROM('P18',1,1,s.actual_on)
 OR e.posted_at<s.created_at OR s.actual_on>(e.posted_at AT TIME ZONE e.time_zone)::date
 OR target.id IS NULL OR target.id IS DISTINCT FROM crest_private.direct_receipt_channel(business,target.channel_id,s.actual_on,e.time_zone)
 OR target.account_id IS DISTINCT FROM(c.basis->'source'->'detail'->>CASE WHEN s.kind='return' THEN 'originAccountId' ELSE 'destinationAccountId' END)::uuid
 OR target.account_id=c.account_id OR(s.fee_cents>0 AND(s.fee_mapping_id IS DISTINCT FROM crest_private.business_transfer_mapping(business,'fee',s.actual_on) OR fee.account_id IN(c.account_id,target.account_id)))
 OR entry IS NULL OR(SELECT count(*) FROM crest.journal_entries WHERE(business_id,event_id)=(business,event))<>1
 OR(SELECT count(*) FROM crest.financial_events WHERE(business_id,group_id)=(business,e.group_id))<>1
 OR NOT EXISTS(SELECT FROM crest.atomic_finance_groups g
  JOIN crest_private.operations o ON(o.business_id,o.operation_id,o.actor_id)=(g.business_id,g.operation_id,g.created_by)
  JOIN crest_private.audit_events a ON(a.business_id,a.operation_id,a.actor_id)=(o.business_id,o.operation_id,o.actor_id)
  JOIN crest.accounting_periods p ON(p.business_id,p.id)=(e.business_id,e.period_id)
  WHERE(g.business_id,g.id,g.operation_id,g.created_by)=(business,e.group_id,s.operation_id,s.created_by)
   AND o.command_type='finance.opening_transfer.record' AND o.state='committed' AND o.schema_version=1 AND o.result_schema_version=1
   AND o.recovery_epoch=g.recovery_epoch AND o.result=receipt AND receipt IS NOT NULL
   AND o.payload_hash=encode(sha256(convert_to(jsonb_build_array('finance.opening_transfer.record',1,business,s.created_by,o.recovery_epoch,crest_private.opening_transfer_body(s))::text,'UTF8')),'hex')
   AND a.entity_kind='opening_transfer_settlements' AND a.entity_id=s.id AND a.entity_version=1 AND a.action='record' AND a.reason=s.reason
   AND a.delta=jsonb_build_object('schemaVersion',1,'before',NULL,'after',receipt)
   AND e.time_zone=p.time_zone AND s.actual_on>=p.starts_on AND s.actual_on<=p.through_on
   AND e.period_generation=coalesce((SELECT max(k.generation) FROM crest.accounting_period_locks k WHERE(k.business_id,k.period_id)=(p.business_id,p.id)),0) AND e.period_generation%2=0)
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OPENING_TRANSFER_SOURCE_REQUIRED';END IF;
 IF EXISTS(WITH expected(account_id,evidence_id,signed_cents) AS(SELECT target.account_id,s.inflow_evidence_id,s.net_cents WHERE s.net_cents>0),
 actual AS(SELECT account_id,evidence_id,signed_cents FROM crest.money_movements WHERE(business_id,event_id)=(business,event))
 (SELECT * FROM expected EXCEPT ALL SELECT * FROM actual) UNION ALL(SELECT * FROM actual EXCEPT ALL SELECT * FROM expected))
 OR EXISTS(SELECT FROM crest.money_movements m LEFT JOIN crest.external_money_evidence x ON(x.business_id,x.id)=(m.business_id,m.evidence_id)
 WHERE(m.business_id,m.event_id)=(business,event) AND(m.opening_transfer_settlement_id IS DISTINCT FROM s.id OR x.id IS NULL
 OR(x.external_account_id,x.signed_cents,x.confirmed_on,x.provider_namespace,x.normalization_rule,x.currency) IS DISTINCT FROM(target.account_id,s.net_cents,s.actual_on,target.provider_namespace,'exact_case_v1','USD')))
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OPENING_TRANSFER_MONEY_REQUIRED';END IF;
 IF EXISTS(WITH expected(account_id,purpose,debit_cents,credit_cents,money_movement_id,fixed_mapping_id,opening_transfer_settlement_id) AS(
 SELECT c.account_id,'opening_transfer_transit'::text,0::bigint,s.gross_cents,NULL::uuid,NULL::uuid,s.id
 UNION ALL SELECT target.account_id,'opening_transfer_money',s.net_cents,0,m.id,NULL,s.id FROM crest.money_movements m WHERE(m.business_id,m.event_id)=(business,event)
 UNION ALL SELECT fee.account_id,'opening_transfer_fee',s.fee_cents,0,NULL,fee.id,s.id WHERE s.fee_cents>0
 ),actual AS(SELECT account_id,purpose,debit_cents,credit_cents,money_movement_id,fixed_mapping_id,opening_transfer_settlement_id FROM crest.journal_lines WHERE(business_id,entry_id)=(business,entry))
 (SELECT * FROM expected EXCEPT ALL SELECT * FROM actual) UNION ALL(SELECT * FROM actual EXCEPT ALL SELECT * FROM expected))
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OPENING_TRANSFER_JOURNAL_REQUIRED';END IF;
END $verify$;
REVOKE ALL ON FUNCTION crest_private.verify_opening_transfer_settlement(uuid,uuid) FROM PUBLIC;
CREATE FUNCTION crest_private.verify_opening_transfer_source_row() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER
SET search_path=pg_catalog,pg_temp SET row_security=on AS $row$
DECLARE event uuid;BEGIN
 SELECT id INTO event FROM crest.financial_events WHERE(business_id,opening_transfer_settlement_id)=(NEW.business_id,NEW.id);
 IF event IS NULL THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OPENING_TRANSFER_POSTING_REQUIRED';END IF;
 PERFORM crest_private.verify_opening_transfer_settlement(NEW.business_id,event);RETURN NULL;
END $row$;
CREATE FUNCTION crest_private.require_opening_transfer_row_owner() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER
SET search_path=pg_catalog,pg_temp SET row_security=on AS $owner$
DECLARE expected uuid;BEGIN
 IF TG_TABLE_NAME='money_movements' THEN SELECT opening_transfer_settlement_id INTO expected FROM crest.financial_events WHERE(business_id,id)=(NEW.business_id,NEW.event_id);
 ELSE SELECT e.opening_transfer_settlement_id INTO expected FROM crest.journal_entries j JOIN crest.financial_events e ON(e.business_id,e.id)=(j.business_id,j.event_id) WHERE(j.business_id,j.id)=(NEW.business_id,NEW.entry_id);END IF;
 IF NEW.opening_transfer_settlement_id IS DISTINCT FROM expected THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OPENING_TRANSFER_ROW_OWNER_REQUIRED';END IF;RETURN NEW;
END $owner$;
REVOKE ALL ON FUNCTION crest_private.verify_opening_transfer_source_row(),crest_private.require_opening_transfer_row_owner() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.verify_opening_transfer_source_row(),crest_private.require_opening_transfer_row_owner() TO crest_schema_owner;
DO $dispatch$ DECLARE definition text;BEGIN
 SELECT pg_get_functiondef('crest_private.verify_finance_event_posting(uuid,uuid)'::regprocedure) INTO definition;
 IF encode(sha256(convert_to(definition,'UTF8')),'hex')<>'53a5c835a90b83443bbf31d1993ed3b4f419e4868af98b77e4bc43e1081cf9a4' THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OPENING_TRANSFER_DISPATCH_BASELINE_REQUIRED';END IF;
 EXECUTE replace(definition,' -- BEGIN OPENING DISPATCH',E' IF saved.opening_transfer_settlement_id IS NOT NULL THEN\n  PERFORM crest_private.verify_opening_transfer_settlement(saved.business_id,saved.id);RETURN;\n END IF;\n -- BEGIN OPENING DISPATCH');
END $dispatch$;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
SET LOCAL ROLE crest_schema_owner;
CREATE CONSTRAINT TRIGGER opening_transfer_source_posted AFTER INSERT ON crest.opening_transfer_settlements DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION crest_private.verify_opening_transfer_source_row();
CREATE TRIGGER opening_transfer_row_owner BEFORE INSERT ON crest.money_movements FOR EACH ROW EXECUTE FUNCTION crest_private.require_opening_transfer_row_owner();
CREATE TRIGGER opening_transfer_row_owner BEFORE INSERT ON crest.journal_lines FOR EACH ROW EXECUTE FUNCTION crest_private.require_opening_transfer_row_owner();
RESET ROLE;
