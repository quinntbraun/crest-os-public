-- Held opening transfer settlement candidate; no production adoption.

RESET ROLE;
-- Held148 source storage. Registered147 and production composition stay unchanged.
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
CREATE TABLE crest.opening_transfer_settlements (
 id uuid PRIMARY KEY,business_id uuid NOT NULL,component_id uuid NOT NULL,
 kind text NOT NULL CHECK(kind IN('arrival','return')),
 actual_on date NOT NULL CHECK(actual_on>=DATE '1900-01-01' AND actual_on<=DATE '9999-12-31'),
 expected_remaining_cents bigint NOT NULL CHECK(expected_remaining_cents>0),
 gross_cents bigint NOT NULL CHECK(gross_cents>0),net_cents bigint NOT NULL CHECK(net_cents>=0),
 fee_state text NOT NULL CHECK(fee_state IN('confirmed','unconfirmed')),
 fee_cents bigint NOT NULL CHECK(fee_cents>=0),fee_confirmation text,
 target_version_id uuid NOT NULL,fee_mapping_id uuid,inflow_evidence_id uuid,inflow_confirmation text,
 settlement_reference text NOT NULL CHECK(char_length(settlement_reference)>=1 AND char_length(settlement_reference)<=200),
 settlement_sha256 text NOT NULL CHECK(settlement_sha256~'^[a-f0-9]{64}$'),
 reason text NOT NULL CHECK(char_length(reason)>=1 AND char_length(reason)<=1000),
 operation_id uuid NOT NULL,created_by uuid NOT NULL,created_at timestamptz NOT NULL DEFAULT clock_timestamp() CHECK(isfinite(created_at)),
 UNIQUE(business_id,id),UNIQUE(business_id,operation_id),
 FOREIGN KEY(business_id,component_id) REFERENCES crest.opening_posted_components(business_id,id),
 FOREIGN KEY(business_id,target_version_id) REFERENCES crest.money_channel_versions(business_id,id),
 FOREIGN KEY(business_id,fee_mapping_id) REFERENCES crest.account_mapping_versions(business_id,id),
 FOREIGN KEY(business_id,inflow_evidence_id) REFERENCES crest.external_money_evidence(business_id,id),
 FOREIGN KEY(business_id,operation_id,created_by) REFERENCES crest_private.operations(business_id,operation_id,actor_id),
 CHECK(gross_cents::numeric=net_cents::numeric+fee_cents::numeric),
 CHECK((fee_cents>0)=(fee_mapping_id IS NOT NULL)),
 CHECK((net_cents>0)=(inflow_evidence_id IS NOT NULL)),
 CHECK((net_cents=0 AND inflow_confirmation IS NULL) OR(net_cents>0 AND inflow_confirmation IS NOT NULL AND char_length(inflow_confirmation)>=1 AND char_length(inflow_confirmation)<=1000)),
 CHECK((fee_state='unconfirmed' AND fee_cents=0 AND fee_confirmation IS NULL) OR(fee_state='confirmed' AND fee_confirmation IS NOT NULL AND char_length(fee_confirmation)>=1 AND char_length(fee_confirmation)<=1000))
);
CREATE INDEX opening_transfer_settlement_lot ON crest.opening_transfer_settlements(business_id,component_id,actual_on,id);
ALTER TABLE crest.financial_events ADD COLUMN opening_transfer_settlement_id uuid;
ALTER TABLE crest.financial_events ADD UNIQUE(business_id,opening_transfer_settlement_id);
ALTER TABLE crest.financial_events ADD FOREIGN KEY(business_id,opening_transfer_settlement_id) REFERENCES crest.opening_transfer_settlements(business_id,id);
ALTER TABLE crest.money_movements ADD COLUMN opening_transfer_settlement_id uuid;
ALTER TABLE crest.money_movements ADD FOREIGN KEY(business_id,opening_transfer_settlement_id) REFERENCES crest.opening_transfer_settlements(business_id,id);
ALTER TABLE crest.journal_lines ADD COLUMN opening_transfer_settlement_id uuid;
ALTER TABLE crest.journal_lines ADD FOREIGN KEY(business_id,opening_transfer_settlement_id) REFERENCES crest.opening_transfer_settlements(business_id,id);
-- Preserve the complete old expression; unknown baselines refuse migration.
DO $checks$ DECLARE old_expression text;digest text;BEGIN
 SELECT pg_get_expr(conbin,conrelid),encode(sha256(convert_to(pg_get_constraintdef(oid,false),'UTF8')),'hex') INTO STRICT old_expression,digest
 FROM pg_constraint WHERE conrelid='crest.financial_events'::regclass AND conname='finance_event_typed_source';
 IF digest<>'a13eb6e7600f267192acaeb81733bf0b377fca32f7ae03cc5f67e2322de9bdef' THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OPENING_TRANSFER_EVENT_BASELINE_REQUIRED';END IF;
 ALTER TABLE crest.financial_events DROP CONSTRAINT finance_event_typed_source;
 EXECUTE format('ALTER TABLE crest.financial_events ADD CONSTRAINT finance_event_typed_source CHECK((opening_transfer_settlement_id IS NULL AND (%s)) OR(opening_transfer_settlement_id IS NOT NULL AND (template=''P18'' AND template_version=1 AND num_nonnulls(business_transfer_leg_id,opening_cutover_id,supplier_payable_settlement_id,supplier_payable_id,collection_failure_settlement_id,collection_failure_recredit_id,refund_transfer_adjustment_id,invoice_id,payment_id,posted_expense_id,unapplication_id,fund_application_id,tip_realization_id,invoice_credit_id,service_refund_id,excess_return_id,tip_return_id,collection_failure_id)=0) IS TRUE))',old_expression);
 SELECT pg_get_expr(conbin,conrelid),encode(sha256(convert_to(pg_get_constraintdef(oid,false),'UTF8')),'hex') INTO STRICT old_expression,digest
 FROM pg_constraint WHERE conrelid='crest.journal_lines'::regclass AND conname='finance_journal_line_typed_source';
 IF digest<>'1ec1ab1ff4626a111ae3da0fbe2fc492a9e2cfb5b20e6118f03737f622b15ec9' THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OPENING_TRANSFER_JOURNAL_BASELINE_REQUIRED';END IF;
 ALTER TABLE crest.journal_lines DROP CONSTRAINT finance_journal_line_typed_source;
 EXECUTE format('ALTER TABLE crest.journal_lines ADD CONSTRAINT finance_journal_line_typed_source CHECK((opening_transfer_settlement_id IS NULL AND (%s)) OR(opening_transfer_settlement_id IS NOT NULL AND (num_nonnulls(business_transfer_leg_id,opening_component_id,supplier_payable_settlement_id,supplier_payable_id,collection_failure_settlement_id,collection_failure_settlement_component_id,collection_failure_recredit_id,refund_transfer_adjustment_id,invoice_item_id,allocation_event_id,unapplication_id,fund_lot_id,receivable_id,fund_application_id,tip_realization_id,tax_payable_movement_id,invoice_credit_id,service_refund_id,excess_return_id,tip_return_id,collection_failure_id,collection_failure_component_id)=0 AND ((purpose=''opening_transfer_money'' AND money_movement_id IS NOT NULL AND fixed_mapping_id IS NULL AND debit_cents>0 AND credit_cents=0) OR(purpose=''opening_transfer_transit'' AND money_movement_id IS NULL AND fixed_mapping_id IS NULL AND debit_cents=0 AND credit_cents>0) OR(purpose=''opening_transfer_fee'' AND money_movement_id IS NULL AND fixed_mapping_id IS NOT NULL AND debit_cents>0 AND credit_cents=0))) IS TRUE))',old_expression);
END $checks$;
ALTER TABLE crest.opening_transfer_settlements ENABLE ROW LEVEL SECURITY;
ALTER TABLE crest.opening_transfer_settlements FORCE ROW LEVEL SECURITY;
REVOKE ALL ON crest.opening_transfer_settlements FROM PUBLIC;
GRANT SELECT,INSERT ON crest.opening_transfer_settlements TO crest_finance_account_owner;
GRANT SELECT ON crest.opening_transfer_settlements TO crest_finance_integrity_owner;
CREATE POLICY opening_transfer_read ON crest.opening_transfer_settlements FOR SELECT TO crest_finance_account_owner USING(business_id=nullif(current_setting('crest.business_id',true),'')::uuid);
CREATE POLICY opening_transfer_integrity ON crest.opening_transfer_settlements FOR SELECT TO crest_finance_integrity_owner USING(true);
CREATE TRIGGER retained_update BEFORE UPDATE ON crest.opening_transfer_settlements FOR EACH ROW EXECUTE FUNCTION crest_private.reject_command_history_removal();
CREATE TRIGGER retained_delete BEFORE DELETE ON crest.opening_transfer_settlements FOR EACH ROW EXECUTE FUNCTION crest_private.reject_command_history_removal();
CREATE TRIGGER retained_truncate BEFORE TRUNCATE ON crest.opening_transfer_settlements FOR EACH STATEMENT EXECUTE FUNCTION crest_private.reject_command_history_removal();
GRANT SELECT ON crest.opening_cutovers,crest.opening_posted_components TO crest_finance_account_owner,crest_finance_integrity_owner;
CREATE POLICY opening_transfer_component_read ON crest.opening_posted_components FOR SELECT TO crest_finance_account_owner USING(business_id=nullif(current_setting('crest.business_id',true),'')::uuid);
CREATE POLICY opening_transfer_cutover_read ON crest.opening_cutovers FOR SELECT TO crest_finance_account_owner USING(business_id=nullif(current_setting('crest.business_id',true),'')::uuid);
RESET ROLE;

SET LOCAL ROLE crest_schema_owner;
DO $tables$ DECLARE source text;BEGIN
  FOREACH source IN ARRAY ARRAY['opening_transfer_settlements','external_money_evidence','money_movements','financial_events','atomic_finance_groups','journal_entries','journal_lines'] LOOP
  EXECUTE format('CREATE POLICY opening_transfer_insert ON crest.%I FOR INSERT TO crest_finance_account_owner WITH CHECK(business_id=nullif(current_setting(''crest.business_id'',true),'''')::uuid AND EXISTS(SELECT FROM crest_private.operations o WHERE o.business_id=nullif(current_setting(''crest.business_id'',true),'''')::uuid AND o.operation_id=nullif(current_setting(''crest.operation_id'',true),'''')::uuid AND o.actor_id=nullif(current_setting(''crest.actor_id'',true),'''')::uuid AND o.command_type=''finance.opening_transfer.record'' AND o.state=''pending''))',source);
 END LOOP;
END $tables$;
CREATE POLICY opening_transfer_operation_read ON crest_private.operations FOR SELECT TO crest_finance_account_owner USING(command_type='finance.opening_transfer.record' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
CREATE POLICY opening_transfer_operation_claim ON crest_private.operations FOR INSERT TO crest_finance_account_owner WITH CHECK(command_type='finance.opening_transfer.record' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND created_by=actor_id AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND state='pending' AND schema_version=1 AND origin='manual' AND import_row_id IS NULL);
CREATE POLICY opening_transfer_operation_finish ON crest_private.operations FOR UPDATE TO crest_finance_account_owner USING(command_type='finance.opening_transfer.record' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND state='pending') WITH CHECK(command_type='finance.opening_transfer.record' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND state='committed');
CREATE POLICY opening_transfer_operation_integrity ON crest_private.operations FOR SELECT TO crest_finance_integrity_owner USING(command_type='finance.opening_transfer.record');
CREATE POLICY opening_transfer_audit_integrity ON crest_private.audit_events FOR SELECT TO crest_finance_integrity_owner USING(entity_kind='opening_transfer_settlements');
CREATE POLICY opening_transfer_audit_append ON crest_private.audit_events FOR INSERT TO crest_finance_account_owner WITH CHECK(entity_kind='opening_transfer_settlements' AND action='record' AND entity_version=1 AND origin='manual' AND import_row_id IS NULL AND reason IS NOT NULL AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND created_by=actor_id AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);

RESET ROLE;


RESET ROLE;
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


RESET ROLE;
-- Held148 trusted writer. No browser/runtime execution grant or activation.
RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.record_fictional_opening_transfer_settlement(
 credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,epoch uuid,operation uuid,body jsonb
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $record$
DECLARE auth jsonb;key text;digest text;claimed uuid;saved record;settlement uuid;component uuid;kind text;on_date date;
 gross bigint;net bigint;fee bigint;remaining numeric;target crest.money_channel_versions;fee_mapping crest.account_mapping_versions;
 c crest.opening_posted_components;cutover crest.opening_cutovers;period record;inflow uuid;group_id uuid;event_id uuid;entry uuid;movement uuid;
 retained crest.opening_transfer_settlements;receipt jsonb;
BEGIN
 IF operation IS NULL OR body IS NULL OR jsonb_typeof(body)<>'object' OR octet_length(body::text)>16000
 OR NOT(body ?& ARRAY['settlementId','componentId','kind','actualOn','targetChannelId','targetVersion','expectedRemainingCents','grossCents','netCents','feeState','feeCents','feeConfirmation','inflowEvidence','settlementEvidence','reason'])
 OR(body-ARRAY['settlementId','componentId','kind','actualOn','targetChannelId','targetVersion','expectedRemainingCents','grossCents','netCents','feeState','feeCents','feeConfirmation','inflowEvidence','settlementEvidence','reason'])<>'{}'::jsonb
 OR NOT crest_private.business_transfer_text(body->'reason',1000)
 OR jsonb_typeof(body->'settlementEvidence') IS DISTINCT FROM 'object'
 OR NOT(body->'settlementEvidence' ?& ARRAY['reference','sha256']) OR((body->'settlementEvidence')-ARRAY['reference','sha256'])<>'{}'::jsonb
 OR NOT crest_private.business_transfer_text(body->'settlementEvidence'->'reference',200)
 OR jsonb_typeof(body->'settlementEvidence'->'sha256') IS DISTINCT FROM 'string' OR(body->'settlementEvidence'->>'sha256')!~'^[a-f0-9]{64}$'
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OPENING_TRANSFER_INPUT_REQUIRED';END IF;
 FOREACH key IN ARRAY ARRAY['settlementId','componentId','targetChannelId'] LOOP
  IF jsonb_typeof(body->key) IS DISTINCT FROM 'string' OR(body->>key)!~'^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OPENING_TRANSFER_INPUT_REQUIRED';END IF;
 END LOOP;
 FOREACH key IN ARRAY ARRAY['targetVersion','expectedRemainingCents','grossCents','netCents','feeCents'] LOOP
  IF jsonb_typeof(body->key) IS DISTINCT FROM 'string' OR(body->>key)!~'^(0|[1-9][0-9]{0,18})$' OR(body->>key)::numeric>9223372036854775807 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OPENING_TRANSFER_INPUT_REQUIRED';END IF;
 END LOOP;
 IF jsonb_typeof(body->'actualOn') IS DISTINCT FROM 'string' OR(body->>'actualOn')!~'^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
 OR(body->>'kind') IS NULL OR(body->>'kind') NOT IN('arrival','return')
 OR(body->>'feeState') IS NULL OR(body->>'feeState') NOT IN('confirmed','unconfirmed')
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OPENING_TRANSFER_INPUT_REQUIRED';END IF;
 settlement:=(body->>'settlementId')::uuid;component:=(body->>'componentId')::uuid;kind:=body->>'kind';on_date:=(body->>'actualOn')::date;
 gross:=(body->>'grossCents')::bigint;net:=(body->>'netCents')::bigint;fee:=(body->>'feeCents')::bigint;
 IF on_date<DATE '1900-01-01' OR gross<=0 OR(body->>'targetVersion')::bigint<1 OR(body->>'expectedRemainingCents')::bigint<1 OR gross::numeric<>net::numeric+fee::numeric
 OR(body->>'feeState'='unconfirmed' AND(fee<>0 OR body->'feeConfirmation'<>'null'::jsonb))
 OR(body->>'feeState'='confirmed' AND NOT crest_private.business_transfer_text(body->'feeConfirmation',1000))
 OR(net>0 AND NOT crest_private.business_transfer_identity_valid(body->'inflowEvidence')) OR(net=0 AND body->'inflowEvidence'<>'null'::jsonb)
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OPENING_TRANSFER_INPUT_REQUIRED';END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 auth:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id',operation::text,true);
 digest:=encode(sha256(convert_to(jsonb_build_array('finance.opening_transfer.record',1,business,actor,epoch,body)::text,'UTF8')),'hex');
 INSERT INTO crest_private.operations(business_id,operation_id,actor_id,command_type,schema_version,recovery_epoch,payload_hash,created_by,origin)
 VALUES(business,operation,actor,'finance.opening_transfer.record',1,epoch,digest,actor,'manual') ON CONFLICT(business_id,operation_id) DO NOTHING RETURNING id INTO claimed;
 IF claimed IS NULL THEN
  SELECT payload_hash,recovery_epoch,state,result,command_type,actor_id INTO saved FROM crest_private.operations o WHERE(o.business_id,o.operation_id)=(business,operation);
  IF NOT FOUND OR(saved.payload_hash,saved.recovery_epoch,saved.state,saved.command_type,saved.actor_id) IS DISTINCT FROM(digest,epoch,'committed','finance.opening_transfer.record',actor) THEN RETURN jsonb_build_object('state','conflict','reason','operation');END IF;
  PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);RETURN jsonb_build_object('state','committed','receipt',saved.result);
 END IF;
 PERFORM f.id FROM crest_private.finance_controls f WHERE f.business_id=business FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_ACCOUNT_SETUP_REQUIRED';END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 SELECT * INTO c FROM crest.opening_posted_components WHERE(business_id,id)=(business,component) AND source_kind='transfer_transit' AND debit_cents>0 AND credit_cents=0;
 IF c.id IS NULL THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OPENING_TRANSFER_LOT_REQUIRED';END IF;
 SELECT * INTO STRICT cutover FROM crest.opening_cutovers WHERE(business_id,id)=(business,c.cutover_id);
 IF cutover.time_zone<>auth->>'timezone' OR on_date<cutover.cutover_on OR on_date>(clock_timestamp() AT TIME ZONE(auth->>'timezone'))::date THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OPENING_TRANSFER_DATE_REQUIRED';END IF;
 SELECT * INTO STRICT period FROM crest_private.require_open_accounting_period(business,on_date,auth->>'timezone');
 SELECT c.debit_cents::numeric-coalesce(sum(s.gross_cents::numeric),0) INTO remaining FROM crest.opening_transfer_settlements s WHERE(s.business_id,s.component_id)=(business,component);
 IF remaining IS DISTINCT FROM(body->>'expectedRemainingCents')::numeric OR gross::numeric>remaining THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='OPENING_TRANSFER_REMAINING_REVIEW_REQUIRED';END IF;
 IF(SELECT count(*) FROM crest.opening_transfer_settlements s WHERE(s.business_id,s.component_id)=(business,component))>=10000 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='OPENING_TRANSFER_CAPACITY_REQUIRED';END IF;
 SELECT * INTO target FROM crest.money_channel_versions v WHERE(v.business_id,v.channel_id,v.version)=(business,(body->>'targetChannelId')::uuid,(body->>'targetVersion')::bigint)
 AND v.id=crest_private.direct_receipt_channel(business,v.channel_id,on_date,auth->>'timezone');
 IF target.id IS NULL OR target.account_id IS DISTINCT FROM(c.basis->'source'->'detail'->>CASE WHEN kind='return' THEN 'originAccountId' ELSE 'destinationAccountId' END)::uuid OR target.account_id=c.account_id THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OPENING_TRANSFER_TARGET_REQUIRED';END IF;
 IF fee>0 THEN
  SELECT * INTO fee_mapping FROM crest.account_mapping_versions WHERE business_id=business AND id=crest_private.business_transfer_mapping(business,'fee',on_date);
  IF fee_mapping.id IS NULL OR fee_mapping.account_id IN(c.account_id,target.account_id) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OPENING_TRANSFER_FEE_MAPPING_REQUIRED';END IF;
 END IF;
 IF net>0 THEN
  INSERT INTO crest.external_money_evidence(business_id,provider_namespace,external_account_id,id_namespace,external_id,raw_reference,normalization_rule,confirmed_on,signed_cents,currency)
  VALUES(business,target.provider_namespace,target.account_id,body->'inflowEvidence'->>'namespace',body->'inflowEvidence'->>'id',body->'inflowEvidence'->>'rawReference','exact_case_v1',on_date,net,'USD') RETURNING id INTO inflow;
 END IF;
 INSERT INTO crest.opening_transfer_settlements(id,business_id,component_id,kind,actual_on,expected_remaining_cents,gross_cents,net_cents,fee_state,fee_cents,fee_confirmation,target_version_id,fee_mapping_id,inflow_evidence_id,inflow_confirmation,settlement_reference,settlement_sha256,reason,operation_id,created_by)
 VALUES(settlement,business,component,kind,on_date,(body->>'expectedRemainingCents')::bigint,gross,net,body->>'feeState',fee,body->>'feeConfirmation',target.id,fee_mapping.id,inflow,body->'inflowEvidence'->>'confirmation',body->'settlementEvidence'->>'reference',body->'settlementEvidence'->>'sha256',body->>'reason',operation,actor) RETURNING * INTO retained;
 INSERT INTO crest.atomic_finance_groups(business_id,commit_sequence,recovery_epoch,created_by,operation_id) SELECT business,coalesce(max(g.commit_sequence),0)+1,epoch,actor,operation FROM crest.atomic_finance_groups g WHERE g.business_id=business RETURNING id INTO group_id;
 INSERT INTO crest.financial_events(business_id,group_id,event_sequence,opening_transfer_settlement_id,period_id,period_generation,effective_on,time_zone,template,template_version)
 VALUES(business,group_id,1,settlement,period.period_id,period.generation,on_date,auth->>'timezone','P18',1) RETURNING id INTO event_id;
 INSERT INTO crest.journal_entries(business_id,event_id,entry_sequence) VALUES(business,event_id,1) RETURNING id INTO entry;
 INSERT INTO crest.journal_lines(business_id,entry_id,account_id,purpose,debit_cents,credit_cents,opening_transfer_settlement_id) VALUES(business,entry,c.account_id,'opening_transfer_transit',0,gross,settlement);
 IF net>0 THEN
  INSERT INTO crest.money_movements(business_id,event_id,account_id,evidence_id,signed_cents,opening_transfer_settlement_id) VALUES(business,event_id,target.account_id,inflow,net,settlement) RETURNING id INTO movement;
  INSERT INTO crest.journal_lines(business_id,entry_id,account_id,purpose,debit_cents,credit_cents,money_movement_id,opening_transfer_settlement_id) VALUES(business,entry,target.account_id,'opening_transfer_money',net,0,movement,settlement);
 END IF;
 IF fee>0 THEN INSERT INTO crest.journal_lines(business_id,entry_id,account_id,purpose,debit_cents,credit_cents,fixed_mapping_id,opening_transfer_settlement_id) VALUES(business,entry,fee_mapping.account_id,'opening_transfer_fee',fee,0,fee_mapping.id,settlement);END IF;
 receipt:=crest_private.opening_transfer_receipt(retained);
 INSERT INTO crest_private.audit_events(business_id,operation_id,actor_id,created_by,entity_kind,entity_id,entity_version,action,reason,delta,origin) VALUES(business,operation,actor,actor,'opening_transfer_settlements',settlement,1,'record',body->>'reason',jsonb_build_object('schemaVersion',1,'before',NULL,'after',receipt),'manual');
 UPDATE crest_private.operations SET state='committed',result_schema_version=1,result=receipt WHERE(business_id,operation_id)=(business,operation);
 RETURN jsonb_build_object('state','committed','receipt',receipt);
 EXCEPTION WHEN unique_violation THEN RAISE EXCEPTION USING ERRCODE='23505',MESSAGE='OPENING_TRANSFER_IDENTITY_REVIEW_REQUIRED';
 WHEN invalid_text_representation OR invalid_datetime_format OR datetime_field_overflow OR numeric_value_out_of_range THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OPENING_TRANSFER_INPUT_REQUIRED';
END $record$;
REVOKE ALL ON FUNCTION crest_commands.record_fictional_opening_transfer_settlement(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,jsonb) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;


RESET ROLE;
-- Reviewed retirement claims the original operation UUID. It never removes or
-- changes a component, bank movement or posted event. No runtime grant here.
SET LOCAL ROLE crest_schema_owner;
CREATE POLICY opening_transfer_retire_read ON crest_private.operations FOR SELECT TO crest_finance_account_owner
 USING(command_type='finance.opening_transfer.retire' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
CREATE POLICY opening_transfer_retire_claim ON crest_private.operations FOR INSERT TO crest_finance_account_owner
 WITH CHECK(command_type='finance.opening_transfer.retire' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND created_by=actor_id AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND schema_version=1 AND state='pending' AND origin='manual' AND import_row_id IS NULL);
CREATE POLICY opening_transfer_retire_finish ON crest_private.operations FOR UPDATE TO crest_finance_account_owner
 USING(command_type='finance.opening_transfer.retire' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND state='pending')
 WITH CHECK(command_type='finance.opening_transfer.retire' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND state='committed');
CREATE POLICY opening_transfer_retire_audit ON crest_private.audit_events FOR INSERT TO crest_finance_account_owner
 WITH CHECK(entity_kind='operations' AND entity_version=1 AND action='retire' AND origin='manual' AND import_row_id IS NULL AND reason IS NOT NULL AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND created_by=actor_id AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND EXISTS(SELECT FROM crest_private.operations o WHERE o.business_id=audit_events.business_id AND o.operation_id=audit_events.operation_id AND o.actor_id=audit_events.actor_id AND o.id=audit_events.entity_id AND o.command_type='finance.opening_transfer.retire' AND o.state='pending'));
CREATE POLICY opening_transfer_retire_integrity ON crest_private.operations FOR SELECT TO crest_finance_integrity_owner USING(command_type='finance.opening_transfer.retire');
CREATE POLICY opening_transfer_retire_audit_integrity ON crest_private.audit_events FOR SELECT TO crest_finance_integrity_owner
 USING(entity_kind='operations' AND EXISTS(SELECT FROM crest_private.operations o WHERE o.business_id=audit_events.business_id AND o.operation_id=audit_events.operation_id AND o.id=audit_events.entity_id AND o.command_type='finance.opening_transfer.retire'));
RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.lookup_fictional_opening_transfer_original(
 credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,
 business uuid,review_epoch uuid,operation uuid,original_epoch uuid,component uuid,settlement uuid
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $lookup$
DECLARE saved record;l crest.opening_transfer_settlements;result jsonb;
BEGIN
 IF operation IS NULL OR original_epoch IS NULL OR component IS NULL OR settlement IS NULL THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OPENING_TRANSFER_ORIGINAL_REQUIRED';END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id',operation::text,true);
 SELECT o.command_type,o.recovery_epoch,o.result INTO saved FROM crest_private.operations o WHERE(o.business_id,o.operation_id,o.actor_id)=(business,operation,actor) AND o.state='committed';
 IF NOT FOUND THEN result:=jsonb_build_object('state',CASE WHEN original_epoch=review_epoch THEN 'absent' ELSE 'review_required' END);
 ELSIF saved.command_type='finance.opening_transfer.retire' THEN
  IF(saved.result->>'originalEpoch',saved.result->>'componentId',saved.result->>'settlementId') IS DISTINCT FROM(original_epoch::text,component::text,settlement::text) THEN result:=jsonb_build_object('state','conflict','reason','operation');
  ELSE result:=jsonb_build_object('state','retired','receipt',saved.result);END IF;
 ELSIF saved.command_type<>'finance.opening_transfer.record' OR saved.recovery_epoch<>original_epoch THEN result:=jsonb_build_object('state','conflict','reason','operation');
 ELSE
  SELECT * INTO l FROM crest.opening_transfer_settlements WHERE(business_id,id,component_id,operation_id,created_by)=(business,settlement,component,operation,actor);
  IF l.id IS NULL OR saved.result IS DISTINCT FROM crest_private.opening_transfer_receipt(l) THEN result:=jsonb_build_object('state','conflict','reason','operation');
  ELSE result:=jsonb_build_object('state','committed','receipt',saved.result);END IF;
 END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);RETURN result;
END $lookup$;
CREATE FUNCTION crest_commands.retire_fictional_opening_transfer_original(
 credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,
 business uuid,review_epoch uuid,operation uuid,original_epoch uuid,component uuid,settlement uuid,reason text
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $retire$
DECLARE claimed uuid;event_id uuid:=gen_random_uuid();decision jsonb;digest text;result jsonb;
BEGIN
 PERFORM crest_commands.lock_financial_retirement_authority($1,$2,$3,$4,$5,$6,$7,$8,$9);
 IF operation IS NULL OR original_epoch IS NULL OR component IS NULL OR settlement IS NULL OR crest_private.business_transfer_text(to_jsonb(reason),1000) IS NOT TRUE THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OPENING_TRANSFER_ORIGINAL_REQUIRED';END IF;
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id',operation::text,true);
 decision:=jsonb_build_object('schemaVersion',1,'state','retired','businessId',business,'operationId',operation,'originalEpoch',original_epoch,'reviewEpoch',review_epoch,'componentId',component,'settlementId',settlement,'auditEventId',event_id);
 digest:=encode(sha256(convert_to(jsonb_build_array('finance.opening_transfer.retire',1,business,actor,decision,reason)::text,'UTF8')),'hex');
 INSERT INTO crest_private.operations(business_id,operation_id,actor_id,command_type,schema_version,recovery_epoch,payload_hash,created_by,origin)
 VALUES(business,operation,actor,'finance.opening_transfer.retire',1,review_epoch,digest,actor,'manual') ON CONFLICT(business_id,operation_id) DO NOTHING RETURNING id INTO claimed;
 IF claimed IS NULL THEN
  result:=crest_commands.lookup_fictional_opening_transfer_original($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13);
  IF result->>'state' IN('absent','review_required') THEN RETURN jsonb_build_object('state','conflict','reason','operation');END IF;RETURN result;
 END IF;
 INSERT INTO crest_private.audit_events(id,business_id,operation_id,actor_id,created_by,entity_kind,entity_id,entity_version,action,reason,delta,origin)
 VALUES(event_id,business,operation,actor,actor,'operations',claimed,1,'retire',reason,jsonb_build_object('schemaVersion',1,'before',NULL,'after',decision),'manual');
 UPDATE crest_private.operations SET state='committed',result_schema_version=1,result=decision WHERE(business_id,operation_id)=(business,operation);
 PERFORM crest_commands.finish_financial_retirement_activity($1,$2,$3,$4,$5,$6,$7,$8,$9,$10);
 RETURN jsonb_build_object('state','retired','receipt',decision);
END $retire$;
REVOKE ALL ON FUNCTION crest_commands.retire_fictional_opening_transfer_original(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,uuid,text) FROM PUBLIC;
REVOKE ALL ON FUNCTION crest_commands.lookup_fictional_opening_transfer_original(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,uuid) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.check_opening_transfer_retirement() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $proof$
DECLARE saved record;decision jsonb;
BEGIN
 SELECT o.id,o.business_id,o.operation_id,o.actor_id,o.command_type,o.schema_version,o.recovery_epoch,o.payload_hash,o.state,o.result_schema_version,o.result INTO saved FROM crest_private.operations o WHERE(o.business_id,o.operation_id)=(NEW.business_id,NEW.operation_id);
 IF saved.command_type IS DISTINCT FROM 'finance.opening_transfer.retire' THEN RETURN NULL;END IF;
 decision:=saved.result;
 IF saved.state<>'committed' OR saved.schema_version<>1 OR saved.result_schema_version<>1
 OR decision->>'originalEpoch' IS NULL OR decision->>'componentId' IS NULL OR decision->>'settlementId' IS NULL OR decision->>'auditEventId' IS NULL
 OR decision IS DISTINCT FROM jsonb_build_object('schemaVersion',1,'state','retired','businessId',saved.business_id,'operationId',saved.operation_id,'originalEpoch',(decision->>'originalEpoch')::uuid,'reviewEpoch',saved.recovery_epoch,'componentId',(decision->>'componentId')::uuid,'settlementId',(decision->>'settlementId')::uuid,'auditEventId',(decision->>'auditEventId')::uuid)
 OR EXISTS(SELECT FROM crest.opening_transfer_settlements l WHERE(l.business_id,l.operation_id)=(saved.business_id,saved.operation_id))
 OR EXISTS(SELECT FROM crest.atomic_finance_groups g WHERE(g.business_id,g.operation_id)=(saved.business_id,saved.operation_id))
 OR(SELECT count(*) FROM crest_private.audit_events a WHERE(a.business_id,a.operation_id)=(saved.business_id,saved.operation_id))<>1
 OR NOT EXISTS(SELECT FROM crest_private.audit_events a WHERE(a.business_id,a.operation_id,a.actor_id,a.entity_id)=(saved.business_id,saved.operation_id,saved.actor_id,saved.id) AND a.id::text=decision->>'auditEventId' AND a.entity_kind='operations' AND a.entity_version=1 AND a.action='retire' AND a.created_by=saved.actor_id AND a.origin='manual' AND a.import_row_id IS NULL
  AND char_length(a.reason)>=1 AND char_length(a.reason)<=1000 AND a.reason=btrim(a.reason) AND a.reason!~'[[:cntrl:]]'
  AND a.delta=jsonb_build_object('schemaVersion',1,'before',NULL,'after',decision)
  AND saved.payload_hash=encode(sha256(convert_to(jsonb_build_array('finance.opening_transfer.retire',1,saved.business_id,saved.actor_id,decision,a.reason)::text,'UTF8')),'hex'))
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OPENING_TRANSFER_RETIREMENT_PROOF_REQUIRED';END IF;RETURN NULL;
END $proof$;
REVOKE ALL ON FUNCTION crest_private.check_opening_transfer_retirement() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.check_opening_transfer_retirement() TO crest_schema_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
SET LOCAL ROLE crest_schema_owner;
CREATE CONSTRAINT TRIGGER opening_transfer_retire_operation_proof AFTER INSERT OR UPDATE ON crest_private.operations DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION crest_private.check_opening_transfer_retirement();
CREATE CONSTRAINT TRIGGER opening_transfer_retire_audit_proof AFTER INSERT ON crest_private.audit_events DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION crest_private.check_opening_transfer_retirement();
RESET ROLE;


RESET ROLE;
-- Held authenticated opening-lot and paginated immutable history readers.
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
CREATE FUNCTION crest_private.opening_transfer_lot(business uuid,component uuid)
RETURNS jsonb LANGUAGE sql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on AS $lot$
 SELECT jsonb_build_object('componentId',c.id,'cutoverId',c.cutover_id,'openingOn',o.cutover_on,
 'departedAt',c.basis->'source'->'detail'->>'departedAt','transferReference',c.basis->'source'->'detail'->>'transferReference',
 'originAccountId',origin.id,'destinationAccountId',destination.id,'transitAccountId',c.account_id,
 'originLabel',coalesce(ov.name,origin.code),'destinationLabel',coalesce(dv.name,destination.code),
 'openingCents',c.debit_cents::text,'remainingTransitCents',(c.debit_cents::numeric-coalesce(t.consumed,0))::text,
 'settlementCount',coalesce(t.count,0)::text,'sequence',(c.plan_sequence*10001+c.component_sequence)::text,
 'state',CASE WHEN c.debit_cents::numeric=coalesce(t.consumed,0) THEN 'settled' ELSE 'in_transit' END)
 FROM crest.opening_posted_components c JOIN crest.opening_cutovers o ON(o.business_id,o.id)=(c.business_id,c.cutover_id)
 JOIN crest.accounts origin ON(origin.business_id,origin.id)=(c.business_id,(c.basis->'source'->'detail'->>'originAccountId')::uuid)
 JOIN crest.accounts destination ON(destination.business_id,destination.id)=(c.business_id,(c.basis->'source'->'detail'->>'destinationAccountId')::uuid)
 LEFT JOIN LATERAL(SELECT name FROM crest.account_versions v WHERE(v.business_id,v.account_id)=(origin.business_id,origin.id) ORDER BY version DESC LIMIT 1)ov ON true
 LEFT JOIN LATERAL(SELECT name FROM crest.account_versions v WHERE(v.business_id,v.account_id)=(destination.business_id,destination.id) ORDER BY version DESC LIMIT 1)dv ON true
 LEFT JOIN LATERAL(SELECT sum(s.gross_cents::numeric) AS consumed,count(*) AS count FROM crest.opening_transfer_settlements s WHERE(s.business_id,s.component_id)=(c.business_id,c.id))t ON true
 WHERE(c.business_id,c.id)=(business,component) AND c.source_kind='transfer_transit' AND c.debit_cents>0 AND c.credit_cents=0;
$lot$;
REVOKE ALL ON FUNCTION crest_private.opening_transfer_lot(uuid,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.opening_transfer_lot(uuid,uuid) TO crest_finance_account_owner;
RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.read_fictional_opening_transfer_lots(
 credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,status text,after_sequence bigint
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $lots$
DECLARE data jsonb;result jsonb;next_cursor text;
BEGIN
 IF status IS NULL OR status NOT IN('all','in_transit','settled') OR(after_sequence IS NOT NULL AND after_sequence<1) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OPENING_TRANSFER_DIRECTORY_REQUIRED';END IF;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id','',true);
 PERFORM f.id FROM crest_private.finance_controls f WHERE f.business_id=business FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_NOT_READY';END IF;
 WITH lots AS MATERIALIZED(SELECT crest_private.opening_transfer_lot(business,c.id) AS item,c.plan_sequence*10001+c.component_sequence AS sequence
 FROM crest.opening_posted_components c WHERE c.business_id=business AND c.source_kind='transfer_transit' AND c.debit_cents>0 AND c.credit_cents=0
 AND(after_sequence IS NULL OR c.plan_sequence*10001+c.component_sequence<after_sequence)),bounded AS(
 SELECT * FROM lots WHERE item IS NOT NULL AND(status='all' OR item->>'state'=status) ORDER BY sequence DESC LIMIT 51)
 SELECT coalesce(jsonb_agg(item ORDER BY sequence DESC),'[]'::jsonb) INTO data FROM bounded;
 IF jsonb_array_length(data)>50 THEN next_cursor:=data->49->>'sequence';data:=data-50;END IF;
 result:=jsonb_build_object('schemaVersion',1,'businessId',business,'status',status,'afterSequence',after_sequence::text,'rows',data,'nextCursor',next_cursor,'completeBooks',false);
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);RETURN result;
END $lots$;
CREATE FUNCTION crest_commands.read_fictional_opening_transfer_history(
 credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,component uuid,after_sequence bigint
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $history$
DECLARE lot jsonb;data jsonb;result jsonb;next_cursor text;
BEGIN
 IF component IS NULL OR(after_sequence IS NOT NULL AND after_sequence<1) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OPENING_TRANSFER_HISTORY_REQUIRED';END IF;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id','',true);
 PERFORM f.id FROM crest_private.finance_controls f WHERE f.business_id=business FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_NOT_READY';END IF;
 lot:=crest_private.opening_transfer_lot(business,component);
 IF lot IS NULL THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OPENING_TRANSFER_SCOPE_REQUIRED';END IF;
 WITH bounded AS(SELECT s,g.commit_sequence,g.recovery_epoch FROM crest.opening_transfer_settlements s
 JOIN crest.financial_events e ON(e.business_id,e.opening_transfer_settlement_id)=(s.business_id,s.id)
 JOIN crest.atomic_finance_groups g ON(g.business_id,g.id)=(e.business_id,e.group_id)
 WHERE(s.business_id,s.component_id)=(business,component) AND(after_sequence IS NULL OR g.commit_sequence<after_sequence)
 ORDER BY g.commit_sequence DESC LIMIT 51)
 SELECT coalesce(jsonb_agg(jsonb_build_object('operation',jsonb_build_object('operationId',(s).operation_id,'recoveryEpoch',recovery_epoch,'componentId',component,'settlementId',(s).id),
 'body',crest_private.opening_transfer_body(s),'receipt',crest_private.opening_transfer_receipt(s),'commitSequence',commit_sequence::text,
 'createdBy',(s).created_by,'createdAt',to_char((s).created_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"')) ORDER BY commit_sequence DESC),'[]'::jsonb) INTO data FROM bounded;
 IF jsonb_array_length(data)>50 THEN next_cursor:=data->49->>'commitSequence';data:=data-50;END IF;
 result:=jsonb_build_object('schemaVersion',1,'businessId',business,'componentId',component,'afterSequence',after_sequence::text,'lot',lot,'rows',data,'nextCursor',next_cursor,'completeBooks',false);
 IF octet_length(result::text)>1048576 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='OPENING_TRANSFER_HISTORY_CAPACITY_REQUIRED';END IF;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);RETURN result;
END $history$;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_opening_transfer_lots(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,text,bigint),crest_commands.read_fictional_opening_transfer_history(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;


RESET ROLE;
-- Held148 complete opening settlement source vocabulary; not compatibility/adoption.
SET LOCAL ROLE crest_schema_owner;
CREATE FUNCTION crest_private.business_source_dictionary_v9()
RETURNS TABLE(source_name text,fields text[],business_column text)
LANGUAGE sql STABLE SET search_path=pg_catalog,pg_temp AS $dictionary$
 SELECT source_name,CASE WHEN source_name=ANY(ARRAY['crest.financial_events','crest.journal_lines','crest.money_movements']) THEN fields||ARRAY['opening_transfer_settlement_id'] ELSE fields END,business_column
 FROM crest_private.business_source_dictionary_v8()
 UNION ALL SELECT 'crest.opening_transfer_settlements',ARRAY['id','business_id','component_id','kind','actual_on','expected_remaining_cents','gross_cents','net_cents','fee_state','fee_cents','fee_confirmation','target_version_id','fee_mapping_id','inflow_evidence_id','inflow_confirmation','settlement_reference','settlement_sha256','reason','operation_id','created_by','created_at'],'business_id';
$dictionary$;
REVOKE ALL ON FUNCTION crest_private.business_source_dictionary_v9() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.business_source_dictionary_v9() TO crest_business_source_owner;
DO $grant$ DECLARE d record;relation oid;projection text;BEGIN
 FOR d IN SELECT * FROM crest_private.business_source_dictionary_v9() WHERE source_name=ANY(ARRAY['crest.opening_transfer_settlements','crest.financial_events','crest.journal_lines','crest.money_movements']) LOOP
  relation:=to_regclass(d.source_name);
  IF NOT EXISTS(SELECT FROM pg_class WHERE oid=relation AND relkind='r' AND relowner='crest_schema_owner'::regrole AND relrowsecurity AND relforcerowsecurity)
  OR d.fields IS DISTINCT FROM(SELECT array_agg(a.attname::text ORDER BY a.attnum) FROM pg_attribute a WHERE a.attrelid=relation AND a.attnum>0 AND NOT a.attisdropped)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OPENING_TRANSFER_SOURCE_SCHEMA_REQUIRED';END IF;
  SELECT string_agg(format('%I',field),',') INTO projection FROM unnest(d.fields) field;
  EXECUTE format('GRANT SELECT(%s) ON %s TO crest_business_source_owner',projection,relation::regclass);
  EXECUTE format('GRANT SELECT ON %s TO crest_backup_reader',relation::regclass);
  IF d.source_name=ANY(ARRAY['crest.opening_transfer_settlements']) THEN
   EXECUTE format('CREATE POLICY current_business_source_scope ON %s FOR SELECT TO crest_business_source_owner USING(business_id=nullif(current_setting(''crest.business_source_business'',true),'''')::uuid)',relation::regclass);
  END IF;
 END LOOP;
END $grant$;
RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands TO crest_business_source_owner;
SET LOCAL ROLE crest_schema_owner;
CREATE FUNCTION crest_commands.business_source_page_v9(requested_business uuid,requested_source text,expected_snapshot text,after_key text[],page_size integer)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER
SET search_path=pg_catalog,pg_temp SET row_security=on SET timezone='UTC' SET datestyle='ISO, YMD' SET bytea_output='hex' SET extra_float_digits=3 AS $source$
DECLARE d record; source_oid oid; pk text[]; projection text; key_sql text; keys jsonb; data jsonb; snapshot_value text; token text; next_cursor jsonb; types jsonb;
BEGIN
 IF current_setting('transaction_isolation')<>'repeatable read' OR current_setting('transaction_read_only')<>'on'
 THEN RAISE EXCEPTION USING ERRCODE='25001',MESSAGE='BUSINESS_SOURCE_SNAPSHOT_REQUIRED'; END IF;
 IF page_size IS NULL OR page_size<1 OR page_size>100 OR requested_business IS NULL
  OR (after_key IS NOT NULL AND (expected_snapshot IS NULL OR cardinality(after_key)<1 OR cardinality(after_key)>16 OR array_position(after_key,NULL) IS NOT NULL))
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='BUSINESS_SOURCE_REQUEST_REQUIRED'; END IF;
 SELECT * INTO d FROM crest_private.business_source_dictionary_v9() WHERE source_name=requested_source;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='BUSINESS_SOURCE_REQUEST_REQUIRED'; END IF;
 PERFORM crest_commands.business_configuration_export_context(requested_business);
 PERFORM set_config('crest.business_source_business',requested_business::text,true);
 snapshot_value:=pg_current_snapshot()::text;
 IF octet_length(snapshot_value)>16384 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='BUSINESS_SOURCE_LIMIT'; END IF;
 token:=encode(sha256(convert_to(jsonb_build_array('crest.business.rows/opening-transfer-settlements-v1',requested_business,pg_backend_pid(),transaction_timestamp(),snapshot_value)::text,'UTF8')),'hex');
 IF expected_snapshot IS NOT NULL AND expected_snapshot<>token THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='BUSINESS_SOURCE_SNAPSHOT_CHANGED'; END IF;
 source_oid:=to_regclass(d.source_name);
 SELECT array_agg(a.attname::text ORDER BY k.position) INTO pk FROM pg_index i
  CROSS JOIN LATERAL unnest(i.indkey) WITH ORDINALITY k(number,position)
  JOIN pg_attribute a ON a.attrelid=i.indrelid AND a.attnum=k.number WHERE i.indrelid=source_oid AND i.indisprimary;
 IF pk IS NULL OR cardinality(pk)>16 OR after_key IS NOT NULL AND cardinality(after_key)<>cardinality(pk)
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='BUSINESS_SOURCE_REQUEST_REQUIRED'; END IF;
 SELECT string_agg(format('%L,%s',field,CASE WHEN a.atttypid='timestamptz'::regtype
  THEN format('to_char(t.%I AT TIME ZONE ''UTC'',''YYYY-MM-DD"T"HH24:MI:SS.US"Z"'')',field)
  ELSE format('t.%I::text',field) END),',' ORDER BY position),
  jsonb_object_agg(field,format_type(a.atttypid,a.atttypmod)) INTO projection,types
  FROM unnest(d.fields) WITH ORDINALITY f(field,position) JOIN pg_attribute a ON a.attrelid=source_oid AND a.attname=field;
 SELECT 'ARRAY['||string_agg(format('t.%I::text',field),',' ORDER BY position)||']::text[]' INTO key_sql FROM unnest(pk) WITH ORDINALITY f(field,position);
 EXECUTE format('SELECT coalesce(jsonb_agg(value ORDER BY key COLLATE "C"),''[]''::jsonb),coalesce(jsonb_agg(to_jsonb(key) ORDER BY key COLLATE "C"),''[]''::jsonb) FROM (SELECT %s AS key,jsonb_build_object(%s) AS value FROM %s t WHERE t.%I=$1 AND ($2::text[] IS NULL OR (%s COLLATE "C")>($2::text[] COLLATE "C")) ORDER BY %s COLLATE "C" LIMIT $3) bounded',key_sql,projection,source_oid::regclass,d.business_column,key_sql,key_sql)
  INTO data,keys USING requested_business,after_key,page_size+1;
 IF jsonb_array_length(data)>page_size THEN data:=data-page_size;next_cursor:=keys->(page_size-1); END IF;
 IF octet_length(data::text)>4194304 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='BUSINESS_SOURCE_LIMIT'; END IF;
 RETURN jsonb_build_object('schemaVersion',1,'businessId',requested_business,'source',requested_source,'snapshotToken',token,
  'observedAt',to_char(transaction_timestamp() AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),
  'columns',d.fields,'types',types,'primaryKey',pk,'rows',data,'nextCursor',next_cursor);
END $source$;
RESET ROLE;
ALTER FUNCTION crest_commands.business_source_page_v9(uuid,text,text,text[],integer) OWNER TO crest_business_source_owner;
REVOKE ALL ON FUNCTION crest_commands.business_source_page_v9(uuid,text,text,text[],integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.business_source_page_v9(uuid,text,text,text[],integer) TO crest_export;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_business_source_owner;


RESET ROLE;
-- Held148 exact opening settlement command grants. Application activation remains separate.
RESET ROLE;
GRANT EXECUTE ON FUNCTION crest_commands.record_fictional_opening_transfer_settlement(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,jsonb),crest_commands.lookup_fictional_opening_transfer_original(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,uuid),crest_commands.retire_fictional_opening_transfer_original(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,uuid,text),crest_commands.read_fictional_opening_transfer_lots(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,text,bigint),crest_commands.read_fictional_opening_transfer_history(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint) TO crest_finance_preview;


RESET ROLE;
-- HELD148 transfer export delivery. Preserve every older request identity.
-- Explicit148 admission through v14; registration remains separate.
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
ALTER TABLE crest_private.export_jobs DROP CONSTRAINT export_jobs_profile_schema_check;
ALTER TABLE crest_private.export_jobs ADD CONSTRAINT export_jobs_profile_schema_check CHECK((profile='crest.business-source-journal-bundle.v1' AND source_schema_version=43) OR(profile='crest.current-business-source-bundle.v1' AND source_schema_version IN(134,135,136,137,138,140,141,142,143,144,145,146,147,148)));
ALTER TABLE crest_private.export_job_snapshots DROP CONSTRAINT export_job_snapshots_source_schema_version_check;
ALTER TABLE crest_private.export_job_snapshots ADD CONSTRAINT export_job_snapshots_source_schema_version_check CHECK(source_schema_version IN(43,134,135,136,137,138,140,141,142,143,144,145,146,147,148));
ALTER TABLE crest_private.export_job_snapshots DROP CONSTRAINT export_job_snapshots_request_text_check;
ALTER TABLE crest_private.export_job_snapshots ADD CONSTRAINT export_job_snapshots_request_text_check CHECK(octet_length(request_text) BETWEEN 1 AND (CASE WHEN source_schema_version IN(136,137,138,140,141,142,143,144,145,146,147,148) THEN 33554432 ELSE 1048576 END));
CREATE OR REPLACE FUNCTION crest_private.source_export_snapshot_plan(original text,j crest_private.export_jobs) RETURNS jsonb LANGUAGE plpgsql VOLATILE SET search_path=pg_catalog,pg_temp AS $$
DECLARE maximum_bytes integer:=CASE WHEN j.source_schema_version IN(136,137,138,140,141,142,143,144,145,146,147,148) THEN 33554432 ELSE 1048576 END;r jsonb;p jsonb;f jsonb;names text[]:=ARRAY[]::text[];ids text[]:=ARRAY[]::text[];previous_name text;name text;n bigint:=0;position integer:=0;stamp timestamptz;plan_text text;
BEGIN
 IF original IS NULL OR octet_length(original) NOT BETWEEN 1 AND maximum_bytes OR NOT(original IS JSON OBJECT WITH UNIQUE KEYS) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CREST_EXPORT_SNAPSHOT_INPUT_REQUIRED';END IF;
 r:=original::jsonb;p:=r->'plan';plan_text:=(original::json->'plan')::text;
 IF NOT crest_private.export_json_object(r,ARRAY['plan','planSha256'])
 OR jsonb_typeof(r->'planSha256') IS DISTINCT FROM 'string' OR r->>'planSha256' IS DISTINCT FROM encode(sha256(convert_to(plan_text,'UTF8')),'hex')
 OR NOT crest_private.export_json_object(p,ARRAY['formatVersion','claim','generationId','observedAt','appReleaseId','sourceSchemaVersion','manifestSha256','parts','totalBytes','referenceClosureComplete','completePortableExport','completeBackup']||CASE WHEN j.source_schema_version IN(136,137,138,140,141,142,143,144,145,146,147,148) THEN ARRAY['originals'] ELSE ARRAY[]::text[] END)
 OR p->'formatVersion' IS DISTINCT FROM '1'::jsonb OR NOT crest_private.source_export_claim_matches(p->'claim',j) OR NOT crest_private.export_json_uuid(p->'generationId')
 OR p->'appReleaseId' IS DISTINCT FROM to_jsonb(j.app_release_id) OR p->'sourceSchemaVersion' IS DISTINCT FROM to_jsonb(j.source_schema_version)
 OR p->'referenceClosureComplete' IS DISTINCT FROM 'false'::jsonb OR p->'completePortableExport' IS DISTINCT FROM 'false'::jsonb OR p->'completeBackup' IS DISTINCT FROM 'false'::jsonb
 OR jsonb_typeof(p->'manifestSha256') IS DISTINCT FROM 'string' OR coalesce(p->>'manifestSha256','')!~'^[a-f0-9]{64}$'
 OR jsonb_typeof(p->'observedAt') IS DISTINCT FROM 'string' OR coalesce(p->>'observedAt','')!~'^[0-9]{4}-[0-9]{2}-[0-9]{2}T([01][0-9]|2[0-3]):[0-5][0-9]:[0-5][0-9](\.[0-9]{1,6})?\+00:00$'
 OR jsonb_typeof(p->'parts') IS DISTINCT FROM 'array' OR jsonb_typeof(p->'totalBytes') IS DISTINCT FROM 'number' OR coalesce(p->>'totalBytes','')!~'^[1-9][0-9]{0,7}$' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CREST_EXPORT_SNAPSHOT_INPUT_REQUIRED';END IF;
 IF jsonb_array_length(p->'parts') NOT BETWEEN 2 AND 1024 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CREST_EXPORT_SNAPSHOT_INPUT_REQUIRED';END IF;
 stamp:=(p->>'observedAt')::timestamptz;
 IF NOT isfinite(stamp) OR stamp>clock_timestamp() OR NOT EXISTS(SELECT 1 FROM crest_private.export_job_attempts a WHERE a.business_id=j.business_id AND a.export_job_id=j.id AND a.id=j.lease_id AND a.leased_at<=stamp) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CREST_EXPORT_SNAPSHOT_INPUT_REQUIRED';END IF;
 FOR f IN SELECT value FROM jsonb_array_elements(p->'parts') LOOP
  position:=position+1;
  IF NOT crest_private.export_json_object(f,ARRAY['partId','fileName','contentType','bytes','sha256']) OR NOT crest_private.export_json_uuid(f->'partId')
  OR jsonb_typeof(f->'fileName') IS DISTINCT FROM 'string' OR coalesce(f->>'fileName','')!~'^[a-z][a-z0-9_]{0,79}\.(csv|json|txt)$'
  OR jsonb_typeof(f->'bytes') IS DISTINCT FROM 'number' OR coalesce(f->>'bytes','')!~'^[1-9][0-9]{0,6}$' OR (f->>'bytes')::bigint>8388608
  OR jsonb_typeof(f->'sha256') IS DISTINCT FROM 'string' OR coalesce(f->>'sha256','')!~'^[a-f0-9]{64}$'
  OR f->'contentType' IS DISTINCT FROM to_jsonb(CASE WHEN right(f->>'fileName',4)='.csv' THEN 'text/csv; charset=utf-8' WHEN right(f->>'fileName',5)='.json' THEN 'application/json' ELSE 'text/plain; charset=utf-8' END)
  OR f->>'fileName'=ANY(names) OR f->>'partId'=ANY(ids) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CREST_EXPORT_SNAPSHOT_INPUT_REQUIRED';END IF;
  name:=f->>'fileName';
  IF position=jsonb_array_length(p->'parts') THEN
   IF name<>'source_manifest.json' OR f->'sha256' IS DISTINCT FROM p->'manifestSha256' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CREST_EXPORT_SNAPSHOT_INPUT_REQUIRED';END IF;
  ELSIF name='source_manifest.json' OR previous_name IS NOT NULL AND name COLLATE "C"<=previous_name COLLATE "C" THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CREST_EXPORT_SNAPSHOT_INPUT_REQUIRED';
  END IF;
  previous_name:=name;names:=array_append(names,name);ids:=array_append(ids,f->>'partId');n:=n+(f->>'bytes')::bigint;
 END LOOP;
 IF n<>(p->>'totalBytes')::bigint OR n>67108864 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CREST_EXPORT_SNAPSHOT_INPUT_REQUIRED';END IF;
 IF j.source_schema_version IN(136,137,138,140,141,142,143,144,145,146,147,148) AND crest_private.source_export_original_index_valid(p->'originals') IS DISTINCT FROM true THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CREST_EXPORT_ORIGINAL_INDEX_REQUIRED';END IF;
 RETURN p;
 EXCEPTION WHEN invalid_text_representation OR invalid_datetime_format OR datetime_field_overflow OR numeric_value_out_of_range THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CREST_EXPORT_SNAPSHOT_INPUT_REQUIRED';
END $$;
CREATE OR REPLACE FUNCTION crest_private.source_export_receipt(business uuid,actor uuid,operation uuid) RETURNS jsonb LANGUAGE plpgsql VOLATILE SET search_path=pg_catalog,pg_temp SET row_security=on AS $$
DECLARE o crest_private.operations;r jsonb;a record;expected_command jsonb;
BEGIN
 SELECT * INTO o FROM crest_private.operations WHERE business_id=business AND actor_id=actor AND operation_id=operation;
 IF NOT FOUND THEN RETURN jsonb_build_object('state','absent');END IF;
 r:=o.result;
 IF o.command_type NOT IN('export.request','export.claim','export.expire','export.stop','export.ready') OR o.schema_version<>1 OR o.state<>'committed' OR o.result_schema_version<>1 OR r IS NULL OR jsonb_typeof(r)<>'object' OR NOT(r?&ARRAY['schemaVersion','command','job','auditEventId']) OR r-ARRAY['schemaVersion','command','job','auditEventId']<>'{}'::jsonb OR r->'schemaVersion' IS DISTINCT FROM '1'::jsonb OR jsonb_typeof(r->'job') IS DISTINCT FROM 'object' OR r->'job'->>'business_id' IS DISTINCT FROM business::text OR r->'job'->>'operation_id' IS DISTINCT FROM operation::text THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CREST_EXPORT_JOB_RESULT_REVIEW_REQUIRED';END IF;
 SELECT id,delta INTO a FROM crest_private.audit_events WHERE business_id=business AND operation_id=operation AND actor_id=actor AND id::text=r->>'auditEventId' AND entity_kind='export_jobs' AND entity_id::text=r->'job'->>'id' AND entity_version::text=r->'job'->>'version' AND action=split_part(o.command_type,'.',2) AND delta->'after'=r->'job';
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CREST_EXPORT_JOB_RESULT_REVIEW_REQUIRED';END IF;
 IF o.command_type='export.ready' THEN
  SELECT crest_private.source_export_ready_command(business,o.recovery_epoch,operation,(r->'job'->>'id')::uuid,c.expected_version::text,c.lease_id,c.generation_id,c.request_sha256) INTO expected_command FROM crest_private.export_job_completions c WHERE c.business_id=business AND c.export_job_id=(r->'job'->>'id')::uuid AND c.operation_id=operation AND c.actor_id=actor AND c.expected_version::text=a.delta->'before'->>'version' AND c.lease_id::text=a.delta->'before'->>'lease_id' AND a.delta->'before'->>'state'='Running' AND r->'job'->>'state'='Ready';
  IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CREST_EXPORT_JOB_RESULT_REVIEW_REQUIRED';END IF;
 ELSE
 expected_command:=crest_private.source_export_command(o.command_type,business,o.recovery_epoch,operation,(r->'job'->>'id')::uuid,a.delta->'before'->>'version',CASE WHEN o.command_type='export.claim' THEN (a.delta->'after'->>'lease_id')::uuid WHEN o.command_type='export.expire' THEN (a.delta->'before'->>'lease_id')::uuid ELSE NULL END,CASE WHEN o.command_type='export.request' THEN r->'job'->>'app_release_id' ELSE NULL END);
 END IF;
 IF o.command_type='export.request' AND r->'job'->>'profile'='crest.current-business-source-bundle.v1' AND r->'job'->'source_schema_version' IN('134'::jsonb,'135'::jsonb,'136'::jsonb,'137'::jsonb,'138'::jsonb,'140'::jsonb,'141'::jsonb,'142'::jsonb,'143'::jsonb,'144'::jsonb,'145'::jsonb,'146'::jsonb,'147'::jsonb,'148'::jsonb) THEN
  expected_command:=jsonb_set(jsonb_set(expected_command,'{reference,profile}','"crest.current-business-source-bundle.v1"'::jsonb),'{reference,sourceSchemaVersion}',r->'job'->'source_schema_version');
 END IF;
 IF r->'command' IS DISTINCT FROM expected_command THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CREST_EXPORT_JOB_RESULT_REVIEW_REQUIRED';END IF;
 RETURN jsonb_build_object('state','committed','operationId',operation,'recoveryEpoch',o.recovery_epoch,'receipt',r);
END $$;
CREATE OR REPLACE FUNCTION crest_private.source_export_request_reference_valid(v jsonb) RETURNS boolean LANGUAGE plpgsql IMMUTABLE SET search_path=pg_catalog,pg_temp AS $$
BEGIN
 IF v IS NULL OR jsonb_typeof(v)<>'object' OR jsonb_typeof(v->'reference') IS DISTINCT FROM 'object' THEN RETURN false;END IF;
 RETURN coalesce(v?&ARRAY['schemaVersion','businessId','commandType','reference'] AND v-ARRAY['schemaVersion','businessId','commandType','reference']='{}'::jsonb
 AND v->'schemaVersion'='1'::jsonb AND crest_private.original_operation_uuid(v->'businessId') AND v->>'commandType'='export.request'
 AND jsonb_typeof(v->'reference')='object'
 AND v->'reference'?&ARRAY['operationId','recoveryEpoch','exportJobId','appReleaseId','profile','sourceSchemaVersion']
 AND (v->'reference')-ARRAY['operationId','recoveryEpoch','exportJobId','appReleaseId','profile','sourceSchemaVersion']='{}'::jsonb
 AND crest_private.original_operation_uuid(v->'reference'->'operationId') AND crest_private.original_operation_uuid(v->'reference'->'recoveryEpoch') AND crest_private.original_operation_uuid(v->'reference'->'exportJobId')
 AND jsonb_typeof(v->'reference'->'appReleaseId')='string' AND v->'reference'->>'appReleaseId'~'^[a-f0-9]{40}$'
 AND ((v->'reference'->>'profile'='crest.business-source-journal-bundle.v1' AND v->'reference'->'sourceSchemaVersion'='43'::jsonb) OR (v->'reference'->>'profile'='crest.current-business-source-bundle.v1' AND v->'reference'->'sourceSchemaVersion' IN('134'::jsonb,'135'::jsonb,'136'::jsonb,'137'::jsonb,'138'::jsonb,'140'::jsonb,'141'::jsonb,'142'::jsonb,'143'::jsonb,'144'::jsonb,'145'::jsonb,'146'::jsonb,'147'::jsonb,'148'::jsonb))),false);
END $$;
CREATE FUNCTION crest_commands.request_current_source_export_v14_for_execution(credential_hash bytea,expected_session uuid,expected_actor uuid,expected_issuer text,expected_subject uuid,expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,expected_epoch uuid,requested_operation uuid,requested_job uuid,requested_release text)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $$
DECLARE context jsonb;digest text;claimed uuid;existing crest_private.operations;j crest_private.export_jobs;after_state jsonb;event uuid;receipt jsonb;result jsonb;
BEGIN
 PERFORM set_config('crest.business_id','',true),set_config('crest.actor_id','',true),set_config('crest.operation_id','',true);
 IF requested_operation IS NULL OR requested_job IS NULL OR requested_release IS NULL OR requested_release!~'^[a-f0-9]{40}$' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CREST_EXPORT_JOB_INPUT_REQUIRED';END IF;
 -- Actor/business/session-update precedes recovery and the original operation
 -- key. No lock spans provider, collection or object-store I/O.
 PERFORM crest_commands.lock_source_export_download_context($1,$2,$3,$4,$5,$6,$7,$8);
 context:=crest_commands.lock_source_export_authority($1,$2,$3,$4,$5,$6,$7,$8,$9);
 PERFORM set_config('crest.business_id',context->>'businessId',true),set_config('crest.actor_id',context->>'actorId',true),set_config('crest.operation_id',requested_operation::text,true);
 -- Retain the canonical request fields; bind the explicit148 source version into the payload hash.
 digest:=encode(sha256(convert_to(jsonb_build_object('schemaVersion',1,'commandType','export.request','businessId',requested_business,'actorId',expected_actor,'recoveryEpoch',expected_epoch,'jobId',requested_job,'expectedVersion',NULL::text,'leaseId',NULL::uuid,'appReleaseId',requested_release,'profile','crest.current-business-source-bundle.v1','sourceSchemaVersion',148)::text,'UTF8')),'hex');
 BEGIN
  INSERT INTO crest_private.operations(business_id,operation_id,actor_id,command_type,schema_version,recovery_epoch,payload_hash,created_by,origin) VALUES(requested_business,requested_operation,expected_actor,'export.request',1,expected_epoch,digest,expected_actor,'manual') ON CONFLICT(business_id,operation_id) DO NOTHING RETURNING id INTO claimed;
  IF claimed IS NULL THEN
   SELECT * INTO existing FROM crest_private.operations WHERE business_id=requested_business AND operation_id=requested_operation;
   PERFORM crest_commands.lock_source_export_authority($1,$2,$3,$4,$5,$6,$7,$8,$9);
   IF existing.id IS NULL OR existing.actor_id IS DISTINCT FROM expected_actor OR existing.command_type IS DISTINCT FROM 'export.request' OR existing.recovery_epoch IS DISTINCT FROM expected_epoch OR existing.payload_hash IS DISTINCT FROM digest THEN RETURN jsonb_build_object('state','conflict','reason','operation');END IF;
   result:=crest_private.source_export_receipt(requested_business,expected_actor,requested_operation);
   PERFORM crest_commands.finish_source_export_foreground_activity($1,$2,$3,$4,$5,$6,$7,$8,$9,$10);
   RETURN jsonb_build_object('state','recorded','result',result);
  END IF;
  INSERT INTO crest_private.export_jobs(id,business_id,actor_id,profile,app_release_id,source_schema_version,recovery_epoch,request_operation_id,state,next_run_at,created_by,updated_by,origin,operation_id) VALUES(requested_job,requested_business,expected_actor,'crest.current-business-source-bundle.v1',requested_release,148,expected_epoch,requested_operation,'Queued',clock_timestamp(),expected_actor,expected_actor,'manual',requested_operation) RETURNING * INTO j;
  after_state:=crest_private.source_export_job_projection(j);
  INSERT INTO crest_private.audit_events(business_id,operation_id,actor_id,created_by,entity_kind,entity_id,entity_version,action,delta,origin) VALUES(requested_business,requested_operation,expected_actor,expected_actor,'export_jobs',requested_job,j.version,'request',jsonb_build_object('schemaVersion',1,'before',NULL,'after',after_state),'manual') RETURNING id INTO event;
  receipt:=jsonb_build_object('schemaVersion',1,'command',jsonb_set(jsonb_set(crest_private.source_export_command('export.request',requested_business,expected_epoch,requested_operation,requested_job,NULL::text,NULL::uuid,requested_release),'{reference,profile}','"crest.current-business-source-bundle.v1"'::jsonb),'{reference,sourceSchemaVersion}','148'::jsonb),'job',after_state,'auditEventId',event);
  UPDATE crest_private.operations SET state='committed',result_schema_version=1,result=receipt WHERE business_id=requested_business AND operation_id=requested_operation;
  result:=crest_private.source_export_receipt(requested_business,expected_actor,requested_operation);
  PERFORM crest_commands.finish_source_export_foreground_activity($1,$2,$3,$4,$5,$6,$7,$8,$9,$10);
  -- Keep the original verified scope through deferred audit checks at COMMIT.
  RETURN jsonb_build_object('state','created','result',result);
 EXCEPTION WHEN unique_violation THEN
  PERFORM crest_commands.lock_source_export_authority($1,$2,$3,$4,$5,$6,$7,$8,$9);
  RETURN jsonb_build_object('state','conflict','reason','active_or_identity');
 END;
END $$;
REVOKE ALL ON FUNCTION crest_commands.request_current_source_export_v14_for_execution(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.request_current_source_export_v14_for_execution(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,text) TO crest_web;
RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands TO crest_command_owner;
ALTER FUNCTION crest_commands.request_current_source_export_v14_for_execution(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,text) OWNER TO crest_command_owner;
SET LOCAL ROLE crest_command_owner;
CREATE OR REPLACE FUNCTION crest_commands.read_source_export_original(credential_hash bytea,expected_session uuid,expected_actor uuid,expected_issuer text,expected_subject uuid,expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,requested_job uuid,requested_generation uuid,requested_kind text,requested_attachment uuid)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $$
DECLARE context jsonb;original jsonb;original_index jsonb;matches jsonb;
BEGIN
 IF requested_attachment IS NULL OR requested_kind IS NULL OR requested_kind NOT IN('expense_receipt','supplier_document','condition_photo') THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CREST_ORIGINAL_FILE_REQUIRED';END IF;
 context:=crest_commands.current_source_export_download($1,$2,$3,$4,$5,$6,$7,$8,$9,$10);
 IF context->'header'->>'profile' IS DISTINCT FROM 'crest.current-business-source-bundle.v1'
 OR (context->'header'->>'sourceSchemaVersion')::integer NOT IN(136,137,138,140,141,142,143,144,145,146,147,148)
 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='CREST_ORIGINAL_EXPORT_UNAVAILABLE';END IF;
 SELECT request_text::jsonb->'plan'->'originals' INTO original_index FROM crest_private.export_job_snapshots WHERE business_id=requested_business AND export_job_id=requested_job AND generation_id=requested_generation;
 IF NOT FOUND OR original_index->>'profile' IS DISTINCT FROM 'crest.source-export-original-index.v1' OR jsonb_typeof(original_index->'files') IS DISTINCT FROM 'array'
 OR coalesce(original_index->>'inventorySha256','')!~'^[a-f0-9]{64}$' THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='CREST_ORIGINAL_EXPORT_UNAVAILABLE';END IF;
 SELECT coalesce(jsonb_agg(value),'[]'::jsonb) INTO matches FROM jsonb_array_elements(original_index->'files') WHERE value->>'kind'=requested_kind AND value->>'attachmentId'=requested_attachment::text;
 IF jsonb_array_length(matches)<>1 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='CREST_ORIGINAL_OUTSIDE_SNAPSHOT';END IF;
 IF (context->'header'->>'sourceSchemaVersion')::integer IN(142,143,144,145,146,147,148) THEN
  original:=crest_private.current_source_export_original_v2(requested_business,requested_kind,requested_attachment);
 ELSE
  original:=crest_private.current_source_export_original(requested_business,requested_kind,requested_attachment);
 END IF;
 IF original->'file' IS DISTINCT FROM matches->0 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='CREST_ORIGINAL_EXPORT_UNAVAILABLE';END IF;
 IF crest_commands.current_source_export_download($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) IS DISTINCT FROM context
 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='CREST_ORIGINAL_EXPORT_UNAVAILABLE';END IF;
 RETURN jsonb_build_object('profile','crest.source-export-original-permit.v1','header',context->'header','authority',context->'authority','indexSha256',original_index->'inventorySha256','file',original->'file','object',original->'object');
END $$;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_command_owner;

-- BEGIN REVIEWED FINANCIAL148 HANDOFF
-- HELD148: financial v26 adds opening settlements; v25 and older receipts keep their identity.
-- Existing v7-v23 receipts and authority checks are unchanged. No activation.
RESET ROLE;
DO $check$
BEGIN
 IF NOT EXISTS(SELECT 1 FROM pg_proc p WHERE p.oid=to_regprocedure('crest_commands.record_posted_finance_export_access(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,integer,text,text,text,text,integer)')
  AND p.proowner='crest_command_owner'::regrole AND p.prosecdef AND p.provolatile='v' AND NOT p.proleakproof
  AND lower(array_to_string(p.proconfig,','))='search_path=pg_catalog, pg_temp,row_security=on'
  AND encode(sha256(convert_to(p.prosrc,'UTF8')),'hex')='363e03d1d8e9f6867576516112b13629ebdd0a6cd64bbd5b04ea25f1550d5ee6') THEN
  RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='CREST_FINANCE148_SOURCE_REVIEW_REQUIRED';
 END IF;
END $check$;
GRANT CREATE ON SCHEMA crest_commands TO crest_command_owner;
SET LOCAL ROLE crest_command_owner;
CREATE OR REPLACE FUNCTION crest_commands.record_posted_finance_export_access(credential_hash bytea,expected_session uuid,expected_actor uuid,
 expected_issuer text,expected_subject uuid,expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,
 expected_epoch uuid,source_version integer,app_release text,observed_at text,manifest_digest text,archive_digest text,archive_bytes integer)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $handoff$
DECLARE operation uuid:=gen_random_uuid(); event uuid; scope jsonb; receipt jsonb; recorded timestamptz; observed timestamptz;
BEGIN
 IF expected_epoch IS NULL OR source_version IS NULL OR source_version NOT BETWEEN 89 AND 999
   OR app_release IS NULL OR app_release!~'^[a-f0-9]{40}$' OR observed_at IS NULL
   OR observed_at!~'^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}(\.[0-9]{1,6})?\+00:00$'
   OR manifest_digest IS NULL OR manifest_digest!~'^[a-f0-9]{64}$' OR archive_digest IS NULL OR archive_digest!~'^[a-f0-9]{64}$'
   OR archive_bytes IS NULL OR archive_bytes NOT BETWEEN 1 AND 8388608 THEN
  RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CREST_POSTED_FINANCE_EXPORT_INPUT_REQUIRED';
 END IF;
 observed:=observed_at::timestamptz;
 IF NOT isfinite(observed) OR observed>clock_timestamp() OR observed<=clock_timestamp()-interval '2 minutes' THEN
  RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CREST_POSTED_FINANCE_EXPORT_INPUT_REQUIRED';
 END IF;
 PERFORM crest_commands.lock_source_export_download_context($1,$2,$3,$4,$5,$6,$7,$8);
 PERFORM crest_commands.lock_source_export_authority($1,$2,$3,$4,$5,$6,$7,$8,expected_epoch);
 PERFORM set_config('crest.business_id',requested_business::text,true),set_config('crest.actor_id',expected_actor::text,true),
   set_config('crest.operation_id',operation::text,true);
 scope:=jsonb_build_object('profile',CASE WHEN source_version=148 THEN 'crest.posted-finance-source.v26' WHEN source_version=147 THEN 'crest.posted-finance-source.v25' WHEN source_version IN(144,145,146) THEN 'crest.posted-finance-source.v24' WHEN source_version>=109 THEN 'crest.posted-finance-source.v23' WHEN source_version>=108 THEN 'crest.posted-finance-source.v22' WHEN source_version>=107 THEN 'crest.posted-finance-source.v21' WHEN source_version>=105 THEN 'crest.posted-finance-source.v20' WHEN source_version>=103 THEN 'crest.posted-finance-source.v19' WHEN source_version>=102 THEN 'crest.posted-finance-source.v18' WHEN source_version>=101 THEN 'crest.posted-finance-source.v17' WHEN source_version>=100 THEN 'crest.posted-finance-source.v16' WHEN source_version>=99 THEN 'crest.posted-finance-source.v15' WHEN source_version>=98 THEN 'crest.posted-finance-source.v14' WHEN source_version>=97 THEN 'crest.posted-finance-source.v13' WHEN source_version>=96 THEN 'crest.posted-finance-source.v12' WHEN source_version>=95 THEN 'crest.posted-finance-source.v11' WHEN source_version>=94 THEN 'crest.posted-finance-source.v10' WHEN source_version>=93 THEN 'crest.posted-finance-source.v9' WHEN source_version>=91 THEN 'crest.posted-finance-source.v8' ELSE 'crest.posted-finance-source.v7' END,'sourceSchemaVersion',source_version,
   'appReleaseId',app_release,'businessId',requested_business,'actorId',expected_actor,'recoveryEpoch',expected_epoch,
   'observedAt',observed_at,'manifestSha256',manifest_digest,'archiveSha256',archive_digest,'archiveBytes',archive_bytes);
 INSERT INTO crest_private.operations(business_id,operation_id,actor_id,command_type,schema_version,recovery_epoch,payload_hash,created_by,origin)
 VALUES(requested_business,operation,expected_actor,'finance.export_access',1,expected_epoch,
  encode(sha256(convert_to(scope::text,'UTF8')),'hex'),expected_actor,'manual');
 INSERT INTO crest_private.audit_events(business_id,operation_id,actor_id,created_by,entity_kind,entity_id,entity_version,action,delta,origin)
 VALUES(requested_business,operation,expected_actor,expected_actor,'finance_export_accesses',operation,1,'authorized_handoff',
  jsonb_build_object('schemaVersion',1,'before',NULL,'after',scope),'manual') RETURNING id,recorded_at INTO event,recorded;
 receipt:=jsonb_build_object('schemaVersion',1,'state','authorized_handoff','operationId',operation,'auditEventId',event,
  'recordedAt',to_char(recorded AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),'scope',scope);
 UPDATE crest_private.operations SET state='committed',result_schema_version=1,result=receipt
 WHERE business_id=requested_business AND operation_id=operation AND actor_id=expected_actor;
 PERFORM crest_commands.finish_source_export_foreground_activity($1,$2,$3,$4,$5,$6,$7,$8,expected_epoch,operation);
 RETURN receipt;
END $handoff$;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_command_owner;

-- END REVIEWED FINANCIAL148 HANDOFF

