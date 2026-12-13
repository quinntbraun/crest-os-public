-- HELD P31: settle named still-unpaid owner obligations from selected custody.
-- No normal runtime, migration/profile adoption or opening-obligation backfill.
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
CREATE TABLE crest.owner_settlements(
 id uuid PRIMARY KEY,business_id uuid NOT NULL,channel_version_id uuid NOT NULL,owner_actor_id uuid NOT NULL,
 mapping_id uuid NOT NULL,account_id uuid NOT NULL,actual_on date NOT NULL,cents bigint NOT NULL CHECK(cents>0),
 flow text NOT NULL CHECK(flow IN('external','noncash_designation')),evidence jsonb NOT NULL,reason text NOT NULL,
 custody_slices jsonb NOT NULL,obligation_slices jsonb NOT NULL,external_evidence_id uuid,
 operation_id uuid NOT NULL,created_by uuid NOT NULL,created_at timestamptz NOT NULL DEFAULT clock_timestamp() CHECK(isfinite(created_at)),
 UNIQUE(business_id,id),UNIQUE(business_id,operation_id),UNIQUE(business_id,external_evidence_id),
 CHECK((flow='external')=(external_evidence_id IS NOT NULL)),
 CHECK((jsonb_typeof(evidence)='object' AND evidence?&ARRAY['reference','sha256'] AND evidence-ARRAY['reference','sha256']='{}'::jsonb AND jsonb_typeof(evidence->'reference')='string' AND char_length(evidence->>'reference') BETWEEN 1 AND 1000 AND evidence->>'reference'=btrim(evidence->>'reference') AND evidence->>'reference'!~'[[:cntrl:]]' AND jsonb_typeof(evidence->'sha256')='string' AND evidence->>'sha256'~'^[0-9a-f]{64}$') IS TRUE),
 CHECK(char_length(reason)>=1 AND char_length(reason)<=1000 AND reason=btrim(reason) AND reason!~'[[:cntrl:]]'),
 FOREIGN KEY(business_id,channel_version_id) REFERENCES crest.money_channel_versions(business_id,id),
 FOREIGN KEY(business_id,owner_actor_id) REFERENCES crest.memberships(business_id,actor_id),
 FOREIGN KEY(business_id,mapping_id) REFERENCES crest.account_mapping_versions(business_id,id),
 FOREIGN KEY(business_id,account_id) REFERENCES crest.accounts(business_id,id),
 FOREIGN KEY(business_id,external_evidence_id) REFERENCES crest.external_money_evidence(business_id,id),
 FOREIGN KEY(business_id,created_by) REFERENCES crest.memberships(business_id,actor_id),
 FOREIGN KEY(business_id,operation_id,created_by) REFERENCES crest_private.operations(business_id,operation_id,actor_id));
CREATE TABLE crest.owner_obligation_consumptions(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),business_id uuid NOT NULL,settlement_id uuid NOT NULL,obligation_id uuid NOT NULL,
 offset_cents bigint NOT NULL CHECK(offset_cents>=0),cents bigint NOT NULL CHECK(cents>0),
 recorded_at timestamptz NOT NULL DEFAULT clock_timestamp() CHECK(isfinite(recorded_at)),
 UNIQUE(business_id,id),CHECK(offset_cents::numeric+cents::numeric<=9223372036854775807),
 FOREIGN KEY(business_id,settlement_id) REFERENCES crest.owner_settlements(business_id,id),
 FOREIGN KEY(business_id,obligation_id) REFERENCES crest.owner_obligations(business_id,id));
CREATE INDEX owner_obligation_ranges ON crest.owner_obligation_consumptions(business_id,obligation_id,offset_cents);
ALTER TABLE crest.financial_events ADD COLUMN owner_settlement_id uuid;
ALTER TABLE crest.financial_events ADD FOREIGN KEY(business_id,owner_settlement_id) REFERENCES crest.owner_settlements(business_id,id);
ALTER TABLE crest.financial_events ADD UNIQUE(business_id,owner_settlement_id);
DO $typed$ DECLARE expression text;ids text;BEGIN
 SELECT pg_get_expr(conbin,conrelid) INTO expression FROM pg_constraint WHERE conrelid='crest.financial_events'::regclass AND conname='finance_event_typed_source';
 IF expression IS NULL OR strpos(expression,'opening_transfer_settlement_id')=0 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_REPAYMENT_EVENT_BASELINE_REQUIRED';END IF;
 SELECT string_agg(quote_ident(attname),',' ORDER BY attname) INTO ids FROM pg_attribute WHERE attrelid='crest.financial_events'::regclass AND attnum>0 AND NOT attisdropped AND attname NOT IN('business_id','group_id','period_id','owner_settlement_id') AND attname LIKE '%_id';
 ALTER TABLE crest.financial_events DROP CONSTRAINT finance_event_typed_source;
 EXECUTE format('ALTER TABLE crest.financial_events ADD CONSTRAINT finance_event_typed_source CHECK((((%s) AND owner_settlement_id IS NULL) OR(owner_settlement_id IS NOT NULL AND template=''P31'' AND template_version=1 AND zero_effect_reason IS NULL AND num_nonnulls(%s)=0)) IS TRUE)',expression,ids);
 SELECT pg_get_expr(conbin,conrelid) INTO expression FROM pg_constraint WHERE conrelid='crest.journal_lines'::regclass AND conname='finance_journal_line_typed_source';
 IF expression IS NULL OR strpos(expression,'expense_owner_funding')=0 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_REPAYMENT_JOURNAL_BASELINE_REQUIRED';END IF;
 SELECT string_agg(quote_ident(attname),',' ORDER BY attname) INTO ids FROM pg_attribute WHERE attrelid='crest.journal_lines'::regclass AND attnum>0 AND NOT attisdropped AND attname NOT IN('business_id','entry_id','account_id','fixed_mapping_id','custody_movement_id') AND attname LIKE '%_id';
 ALTER TABLE crest.journal_lines DROP CONSTRAINT finance_journal_line_typed_source;
 EXECUTE format('ALTER TABLE crest.journal_lines ADD CONSTRAINT finance_journal_line_typed_source CHECK(((%s) OR(num_nonnulls(%s)=0 AND ((purpose=''owner_repayment'' AND fixed_mapping_id IS NOT NULL AND custody_movement_id IS NULL AND debit_cents>0 AND credit_cents=0) OR(purpose=''owner_repayment_custody'' AND fixed_mapping_id IS NULL AND custody_movement_id IS NOT NULL AND debit_cents=0 AND credit_cents>0)))) IS TRUE)',expression,ids);
END $typed$;
DO $tables$ DECLARE relation text;BEGIN
 FOREACH relation IN ARRAY ARRAY['owner_settlements','owner_obligation_consumptions'] LOOP
 EXECUTE format('ALTER TABLE crest.%I ENABLE ROW LEVEL SECURITY',relation);EXECUTE format('ALTER TABLE crest.%I FORCE ROW LEVEL SECURITY',relation);
 EXECUTE format('GRANT SELECT ON crest.%I TO crest_finance_integrity_owner',relation);EXECUTE format('CREATE POLICY repayment_integrity_read ON crest.%I FOR SELECT TO crest_finance_integrity_owner USING(true)',relation);
 EXECUTE format('CREATE TRIGGER %I BEFORE UPDATE OR DELETE OR TRUNCATE ON crest.%I FOR EACH STATEMENT EXECUTE FUNCTION crest_private.reject_command_history_removal()',relation||'_retained',relation);
 END LOOP;
 FOREACH relation IN ARRAY ARRAY['owner_settlements','owner_obligation_consumptions','owner_custody_movements','owner_custody_consumptions','financial_events','atomic_finance_groups','journal_entries','journal_lines','external_money_evidence'] LOOP
 EXECUTE format('GRANT SELECT,INSERT ON crest.%I TO crest_finance_account_owner',relation);
 IF relation IN('owner_settlements','owner_obligation_consumptions') THEN EXECUTE format('CREATE POLICY repayment_owner_read ON crest.%I FOR SELECT TO crest_finance_account_owner USING(business_id=nullif(current_setting(''crest.business_id'',true),'''')::uuid)',relation);END IF;
 EXECUTE format('CREATE POLICY repayment_append ON crest.%I FOR INSERT TO crest_finance_account_owner WITH CHECK(business_id=nullif(current_setting(''crest.business_id'',true),'''')::uuid AND EXISTS(SELECT FROM crest_private.operations o WHERE o.business_id=%I.business_id AND o.operation_id=nullif(current_setting(''crest.operation_id'',true),'''')::uuid AND o.actor_id=nullif(current_setting(''crest.actor_id'',true),'''')::uuid AND o.command_type=''finance.owner.reimburse'' AND o.state=''pending''))',relation,relation);
 END LOOP;
END $tables$;
CREATE POLICY repayment_operation_read ON crest_private.operations FOR SELECT TO crest_finance_account_owner USING(command_type IN('finance.owner.reimburse','finance.owner.reimburse.retire') AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
CREATE POLICY repayment_operation_claim ON crest_private.operations FOR INSERT TO crest_finance_account_owner WITH CHECK(command_type IN('finance.owner.reimburse','finance.owner.reimburse.retire') AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND created_by=actor_id AND state='pending' AND schema_version=1 AND origin='manual' AND import_row_id IS NULL);
CREATE POLICY repayment_operation_finish ON crest_private.operations FOR UPDATE TO crest_finance_account_owner USING(command_type IN('finance.owner.reimburse','finance.owner.reimburse.retire') AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND state='pending') WITH CHECK(command_type IN('finance.owner.reimburse','finance.owner.reimburse.retire') AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND state='committed');
CREATE POLICY repayment_operation_integrity ON crest_private.operations FOR SELECT TO crest_finance_integrity_owner USING(command_type IN('finance.owner.reimburse','finance.owner.reimburse.retire'));
CREATE POLICY repayment_audit_integrity ON crest_private.audit_events FOR SELECT TO crest_finance_integrity_owner USING(entity_kind='owner_settlements');
CREATE POLICY repayment_audit_append ON crest_private.audit_events FOR INSERT TO crest_finance_account_owner WITH CHECK(entity_kind='owner_settlements' AND action='record' AND entity_version=1 AND origin='manual' AND import_row_id IS NULL AND reason IS NOT NULL AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND created_by=actor_id);
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
-- Preserve v1 fee hashes. The new event pointer is necessarily null on every old fee source.
DO $fee$ DECLARE definition text;needle text:='jsonb_build_array(to_jsonb(e),to_jsonb(j),(to_jsonb(l)-''custody_movement_id''),to_jsonb(m))';BEGIN
 SELECT pg_get_functiondef(p.oid) INTO definition FROM pg_proc p WHERE p.oid='crest_private.embedded_fee_line(uuid,uuid,uuid)'::regprocedure AND p.proowner='crest_finance_integrity_owner'::regrole;
 IF definition IS NULL OR strpos(definition,needle)=0 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_REPAYMENT_FEE_BASELINE_REQUIRED';END IF;
 EXECUTE replace(definition,needle,'jsonb_build_array((to_jsonb(e)-''owner_settlement_id''),to_jsonb(j),(to_jsonb(l)-''custody_movement_id''),to_jsonb(m))');
END $fee$;
CREATE FUNCTION crest_private.owner_repayment_slices(value jsonb,key text) RETURNS numeric LANGUAGE plpgsql IMMUTABLE SET search_path=pg_catalog,pg_temp AS $slices$
DECLARE item jsonb;total numeric:=0;BEGIN
 IF key NOT IN('lotId','obligationId') OR jsonb_typeof(value) IS DISTINCT FROM 'array' OR jsonb_array_length(value) NOT BETWEEN 1 AND 256 OR octet_length(value::text)>65536 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_REPAYMENT_SELECTION_REQUIRED';END IF;
 FOR item IN SELECT jsonb_array_elements(value) LOOP
 IF jsonb_typeof(item) IS DISTINCT FROM 'object' OR NOT item?&ARRAY[key,'offsetCents','cents'] OR item-ARRAY[key,'offsetCents','cents']<>'{}'::jsonb
 OR jsonb_typeof(item->key) IS DISTINCT FROM 'string' OR item->>key!~'^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
 OR jsonb_typeof(item->'offsetCents') IS DISTINCT FROM 'string' OR item->>'offsetCents'!~'^(0|[1-9][0-9]{0,18})$' OR jsonb_typeof(item->'cents') IS DISTINCT FROM 'string' OR item->>'cents'!~'^[1-9][0-9]{0,18}$'
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_REPAYMENT_SELECTION_REQUIRED';END IF;
 IF (item->>'offsetCents')::numeric+(item->>'cents')::numeric>9223372036854775807 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_REPAYMENT_SELECTION_REQUIRED';END IF;
 total:=total+(item->>'cents')::numeric;END LOOP;
 IF total>9223372036854775807 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_REPAYMENT_SELECTION_REQUIRED';END IF;RETURN total;
END $slices$;
CREATE FUNCTION crest_private.owner_repayment_snapshot(s crest.owner_settlements) RETURNS jsonb LANGUAGE sql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on AS $snapshot$
 SELECT jsonb_build_object('schemaVersion',1,'businessId',s.business_id,'settlementId',s.id,'eventId',e.id,'channelVersionId',s.channel_version_id,'ownerId',s.owner_actor_id,'mappingId',s.mapping_id,'accountId',s.account_id,'actualOn',to_char(s.actual_on,'YYYY-MM-DD'),'cents',s.cents::text,'flow',s.flow,'evidence',s.evidence,'reason',s.reason,'externalEvidenceId',s.external_evidence_id,'custody',jsonb_build_object('movementId',m.id,'selectedSlices',s.custody_slices),'obligations',s.obligation_slices)
 FROM crest.financial_events e JOIN crest.owner_custody_movements m ON(m.business_id,m.event_id)=(e.business_id,e.id) WHERE(e.business_id,e.owner_settlement_id)=(s.business_id,s.id);
$snapshot$;
CREATE FUNCTION crest_private.verify_owner_repayment(business uuid,event uuid) RETURNS void LANGUAGE plpgsql SET search_path=pg_catalog,pg_temp SET row_security=on AS $verify$
DECLARE s crest.owner_settlements;e crest.financial_events;v crest.money_channel_versions;m crest.owner_custody_movements;g crest.atomic_finance_groups;receipt jsonb;journal uuid;identity jsonb:=NULL;BEGIN
 SELECT * INTO STRICT e FROM crest.financial_events WHERE business_id=$1 AND id=$2;SELECT * INTO STRICT s FROM crest.owner_settlements WHERE business_id=$1 AND id=e.owner_settlement_id;
 SELECT * INTO STRICT v FROM crest.money_channel_versions WHERE business_id=$1 AND id=s.channel_version_id;SELECT * INTO STRICT m FROM crest.owner_custody_movements WHERE business_id=$1 AND event_id=$2;SELECT * INTO STRICT g FROM crest.atomic_finance_groups WHERE business_id=$1 AND id=e.group_id;
 IF s.flow='external' THEN SELECT jsonb_build_object('namespace',x.id_namespace,'id',x.external_id,'rawReference',x.raw_reference) INTO identity FROM crest.external_money_evidence x WHERE(x.business_id,x.id,x.provider_namespace,x.external_account_id,x.confirmed_on,x.signed_cents,x.currency)=(s.business_id,s.external_evidence_id,v.provider_namespace,v.account_id,s.actual_on,-s.cents,'USD');IF identity IS NULL THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_REPAYMENT_EVIDENCE_REQUIRED';END IF;END IF;
 IF crest_private.owner_repayment_slices(s.custody_slices,'lotId')<>s.cents OR crest_private.owner_repayment_slices(s.obligation_slices,'obligationId')<>s.cents
 OR (e.template,e.template_version,e.event_sequence,e.effective_on) IS DISTINCT FROM('P31'::text,1,1,s.actual_on) OR e.posted_at<s.created_at OR s.actual_on>(e.posted_at AT TIME ZONE e.time_zone)::date
 OR (g.operation_id,g.created_by) IS DISTINCT FROM(s.operation_id,s.created_by)
 OR v.id IS DISTINCT FROM crest_private.owner_custody_receipt_channel(business,v.channel_id,s.actual_on,e.time_zone) OR s.owner_actor_id IS DISTINCT FROM v.owner_actor_id
 OR s.mapping_id IS DISTINCT FROM crest_private.owner_funding_mapping(business,'due_owner',s.actual_on)
 OR NOT EXISTS(SELECT FROM crest.account_mapping_versions a WHERE(a.business_id,a.id,a.account_id)=(business,s.mapping_id,s.account_id))
 OR (m.channel_id,m.channel_version_id,m.account_id,m.owner_actor_id,m.direction,m.cause,m.flow,m.cents,m.evidence_id) IS DISTINCT FROM(v.channel_id,v.id,v.account_id,v.owner_actor_id,'decrease'::text,'owner_reimbursement'::text,s.flow,s.cents,s.external_evidence_id)
 OR EXISTS(SELECT FROM crest.money_movements WHERE business_id=$1 AND event_id=$2)
 OR (SELECT count(*) FROM crest.owner_custody_consumptions x WHERE(x.business_id,x.movement_id)=(business,m.id))<>jsonb_array_length(s.custody_slices)
 OR EXISTS(SELECT FROM jsonb_array_elements(s.custody_slices) item WHERE NOT EXISTS(SELECT FROM crest.owner_custody_consumptions x WHERE(x.business_id,x.movement_id,x.lot_id::text,x.offset_cents::text,x.cents::text)=(business,m.id,item->>'lotId',item->>'offsetCents',item->>'cents')))
 OR (SELECT count(*) FROM crest.owner_obligation_consumptions x WHERE(x.business_id,x.settlement_id)=(business,s.id))<>jsonb_array_length(s.obligation_slices)
 OR EXISTS(SELECT FROM jsonb_array_elements(s.obligation_slices) item WHERE NOT EXISTS(SELECT FROM crest.owner_obligation_consumptions x WHERE(x.business_id,x.settlement_id,x.obligation_id::text,x.offset_cents::text,x.cents::text)=(business,s.id,item->>'obligationId',item->>'offsetCents',item->>'cents')))
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_REPAYMENT_SOURCE_REQUIRED';END IF;
 IF EXISTS(SELECT FROM crest.owner_obligation_consumptions x JOIN crest.owner_obligations origin ON(origin.business_id,origin.id)=(x.business_id,x.obligation_id) JOIN crest.financial_events oe ON(oe.business_id,oe.id)=(origin.business_id,origin.event_id) JOIN crest.atomic_finance_groups og ON(og.business_id,og.id)=(oe.business_id,oe.group_id)
 WHERE(x.business_id,x.settlement_id)=(business,s.id) AND(origin.owner_actor_id<>s.owner_actor_id OR origin.account_id<>s.account_id OR x.offset_cents::numeric+x.cents::numeric>origin.cents OR(oe.effective_on,og.commit_sequence,oe.event_sequence)>=(e.effective_on,g.commit_sequence,e.event_sequence)))
 OR EXISTS(SELECT FROM crest.owner_obligation_consumptions a JOIN crest.owner_obligation_consumptions b ON b.business_id=a.business_id AND b.obligation_id=a.obligation_id AND a.id<>b.id WHERE a.business_id=business AND a.offset_cents::numeric<b.offset_cents::numeric+b.cents AND b.offset_cents::numeric<a.offset_cents::numeric+a.cents)
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_UNPAID_OBLIGATION_REQUIRED';END IF;
 SELECT id INTO journal FROM crest.journal_entries WHERE business_id=$1 AND event_id=$2;
 IF (SELECT count(*) FROM crest.journal_entries WHERE business_id=$1 AND event_id=$2)<>1 OR (SELECT count(*) FROM crest.journal_lines WHERE business_id=$1 AND entry_id=journal)<>2
 OR NOT EXISTS(SELECT FROM crest.journal_lines WHERE business_id=$1 AND entry_id=journal AND purpose='owner_repayment' AND account_id=s.account_id AND fixed_mapping_id=s.mapping_id AND debit_cents=s.cents AND credit_cents=0)
 OR NOT EXISTS(SELECT FROM crest.journal_lines WHERE business_id=$1 AND entry_id=journal AND purpose='owner_repayment_custody' AND account_id=v.account_id AND custody_movement_id=m.id AND credit_cents=s.cents AND debit_cents=0)
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_REPAYMENT_JOURNAL_REQUIRED';END IF;
 receipt:=crest_private.owner_repayment_snapshot(s);
 IF NOT EXISTS(SELECT FROM crest_private.operations o JOIN crest_private.audit_events a ON(a.business_id,a.operation_id,a.actor_id)=(o.business_id,o.operation_id,o.actor_id) JOIN crest.accounting_periods p ON(p.business_id,p.id)=(e.business_id,e.period_id)
 WHERE(o.business_id,o.operation_id,o.actor_id,o.command_type,o.state,o.recovery_epoch)=(business,s.operation_id,s.created_by,'finance.owner.reimburse','committed',g.recovery_epoch)
 AND o.result=receipt AND o.payload_hash=encode(sha256(convert_to(jsonb_build_array('finance.owner.reimburse',1,business,s.created_by,g.recovery_epoch,s.id,v.channel_id,v.version,s.actual_on,s.flow,s.custody_slices,s.obligation_slices,s.evidence,s.reason,identity)::text,'UTF8')),'hex')
 AND(a.entity_kind,a.entity_id,a.entity_version,a.action,a.reason)=('owner_settlements',s.id,1,'record',s.reason) AND a.delta=jsonb_build_object('schemaVersion',1,'before',NULL,'after',receipt)
 AND p.time_zone=e.time_zone AND e.effective_on BETWEEN p.starts_on AND p.through_on AND e.period_generation=coalesce((SELECT max(generation) FROM crest.accounting_period_locks WHERE business_id=business AND period_id=p.id),0))
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_REPAYMENT_AUDIT_REQUIRED';END IF;
END $verify$;
CREATE FUNCTION crest_private.check_owner_repayment_row() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $row$
DECLARE event uuid;settlement uuid;BEGIN IF TG_TABLE_NAME='owner_settlements' THEN settlement:=NEW.id;ELSE settlement:=NEW.settlement_id;END IF;SELECT id INTO event FROM crest.financial_events WHERE business_id=NEW.business_id AND owner_settlement_id=settlement;PERFORM crest_private.verify_owner_repayment(NEW.business_id,event);RETURN NULL;END $row$;
REVOKE ALL ON FUNCTION crest_private.owner_repayment_slices(jsonb,text),crest_private.owner_repayment_snapshot(crest.owner_settlements),crest_private.verify_owner_repayment(uuid,uuid),crest_private.check_owner_repayment_row() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.owner_repayment_slices(jsonb,text),crest_private.owner_repayment_snapshot(crest.owner_settlements) TO crest_finance_account_owner;
GRANT EXECUTE ON FUNCTION crest_private.check_owner_repayment_row() TO crest_schema_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
SET LOCAL ROLE crest_schema_owner;
CREATE CONSTRAINT TRIGGER owner_repayment_complete AFTER INSERT ON crest.owner_settlements DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION crest_private.check_owner_repayment_row();
CREATE CONSTRAINT TRIGGER owner_obligation_consumption_complete AFTER INSERT ON crest.owner_obligation_consumptions DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION crest_private.check_owner_repayment_row();
RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.reimburse_fictional_owner(
 credential_hash bytea,expected_session uuid,expected_actor uuid,expected_issuer text,expected_subject uuid,expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,
 expected_epoch uuid,requested_operation uuid,requested_settlement uuid,requested_channel uuid,expected_channel_version bigint,actual_on date,flow text,custody_slices jsonb,obligation_slices jsonb,evidence jsonb,reason text,external_identity jsonb
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $post$
DECLARE auth jsonb;digest text;claimed uuid;saved record;v crest.money_channel_versions;mapping crest.account_mapping_versions;period record;s crest.owner_settlements;group_id uuid;event_id uuid;journal uuid;movement uuid;external_id uuid;gross bigint;receipt jsonb;BEGIN
 IF requested_operation IS NULL OR requested_settlement IS NULL OR requested_channel IS NULL OR expected_channel_version IS NULL OR expected_channel_version<1 OR actual_on IS NULL OR actual_on<DATE '1900-01-01' OR actual_on>DATE '9999-12-31' OR flow IS NULL OR flow NOT IN('external','noncash_designation')
 OR reason IS NULL OR char_length(reason) NOT BETWEEN 1 AND 1000 OR reason<>btrim(reason) OR reason~'[[:cntrl:]]'
 OR jsonb_typeof(evidence) IS DISTINCT FROM 'object' OR NOT evidence?&ARRAY['reference','sha256'] OR evidence-ARRAY['reference','sha256']<>'{}'::jsonb
 OR jsonb_typeof(evidence->'reference') IS DISTINCT FROM 'string' OR char_length(evidence->>'reference') NOT BETWEEN 1 AND 1000 OR evidence->>'reference'<>btrim(evidence->>'reference') OR evidence->>'reference'~'[[:cntrl:]]'
 OR jsonb_typeof(evidence->'sha256') IS DISTINCT FROM 'string' OR evidence->>'sha256'!~'^[0-9a-f]{64}$'
 OR (flow='external') IS DISTINCT FROM(external_identity IS NOT NULL)
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_REPAYMENT_REVIEW_REQUIRED';END IF;
 IF external_identity IS NOT NULL AND(jsonb_typeof(external_identity) IS DISTINCT FROM 'object' OR NOT external_identity?&ARRAY['namespace','id','rawReference'] OR external_identity-ARRAY['namespace','id','rawReference']<>'{}'::jsonb
 OR jsonb_typeof(external_identity->'namespace') IS DISTINCT FROM 'string' OR external_identity->>'namespace'!~'^[A-Za-z0-9][A-Za-z0-9_.-]{0,79}$' OR jsonb_typeof(external_identity->'id') IS DISTINCT FROM 'string' OR char_length(external_identity->>'id') NOT BETWEEN 1 AND 200 OR external_identity->>'id'<>btrim(external_identity->>'id') OR external_identity->>'id'~'[[:cntrl:]]'
 OR jsonb_typeof(external_identity->'rawReference') IS DISTINCT FROM 'string' OR char_length(external_identity->>'rawReference') NOT BETWEEN 1 AND 1000 OR external_identity->>'rawReference'<>btrim(external_identity->>'rawReference') OR external_identity->>'rawReference'~'[[:cntrl:]]') THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_REPAYMENT_REVIEW_REQUIRED';END IF;
 gross:=crest_private.owner_repayment_slices(custody_slices,'lotId');IF gross<>crest_private.owner_repayment_slices(obligation_slices,'obligationId') THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_REPAYMENT_EXACT_FUNDING_REQUIRED';END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);auth:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 PERFORM set_config('crest.business_id',requested_business::text,true),set_config('crest.actor_id',expected_actor::text,true),set_config('crest.operation_id',requested_operation::text,true);
 digest:=encode(sha256(convert_to(jsonb_build_array('finance.owner.reimburse',1,requested_business,expected_actor,expected_epoch,requested_settlement,requested_channel,expected_channel_version,actual_on,flow,custody_slices,obligation_slices,evidence,reason,external_identity)::text,'UTF8')),'hex');
 INSERT INTO crest_private.operations(business_id,operation_id,actor_id,command_type,schema_version,recovery_epoch,payload_hash,created_by,origin) VALUES(requested_business,requested_operation,expected_actor,'finance.owner.reimburse',1,expected_epoch,digest,expected_actor,'manual') ON CONFLICT(business_id,operation_id) DO NOTHING RETURNING id INTO claimed;
 IF claimed IS NULL THEN SELECT o.* INTO saved FROM crest_private.operations o WHERE o.business_id=requested_business AND o.operation_id=requested_operation AND o.actor_id=expected_actor AND o.command_type='finance.owner.reimburse' AND o.state='committed';IF NOT FOUND OR(saved.payload_hash,saved.recovery_epoch) IS DISTINCT FROM(digest,expected_epoch) THEN RETURN jsonb_build_object('state','conflict','reason','operation');END IF;PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);RETURN jsonb_build_object('state','committed','receipt',saved.result);END IF;
 PERFORM id FROM crest_private.finance_controls WHERE business_id=requested_business FOR UPDATE;IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='FINANCE_ACCOUNT_SETUP_REQUIRED';END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 SELECT * INTO v FROM crest.money_channel_versions WHERE business_id=requested_business AND id=crest_private.owner_custody_receipt_channel(requested_business,requested_channel,actual_on,auth->>'timezone');
 IF v.id IS NULL OR v.version<>expected_channel_version OR actual_on>(clock_timestamp() AT TIME ZONE(auth->>'timezone'))::date THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_REPAYMENT_CHANNEL_REQUIRED';END IF;
 SELECT * INTO STRICT mapping FROM crest.account_mapping_versions WHERE business_id=requested_business AND id=crest_private.owner_funding_mapping(requested_business,'due_owner',actual_on);
 SELECT * INTO STRICT period FROM crest_private.require_open_accounting_period(requested_business,actual_on,auth->>'timezone');
 IF flow='external' THEN INSERT INTO crest.external_money_evidence(business_id,provider_namespace,external_account_id,id_namespace,external_id,raw_reference,normalization_rule,confirmed_on,signed_cents,currency) VALUES(requested_business,v.provider_namespace,v.account_id,external_identity->>'namespace',external_identity->>'id',external_identity->>'rawReference','exact_case_v1',actual_on,-gross,'USD') RETURNING id INTO external_id;END IF;
 INSERT INTO crest.owner_settlements(id,business_id,channel_version_id,owner_actor_id,mapping_id,account_id,actual_on,cents,flow,evidence,reason,custody_slices,obligation_slices,external_evidence_id,operation_id,created_by) VALUES(requested_settlement,requested_business,v.id,v.owner_actor_id,mapping.id,mapping.account_id,actual_on,gross,flow,evidence,reason,custody_slices,obligation_slices,external_id,requested_operation,expected_actor) RETURNING * INTO s;
 INSERT INTO crest.atomic_finance_groups(business_id,commit_sequence,recovery_epoch,created_by,operation_id) SELECT requested_business,coalesce(max(commit_sequence),0)+1,expected_epoch,expected_actor,requested_operation FROM crest.atomic_finance_groups WHERE business_id=requested_business RETURNING id INTO group_id;
 INSERT INTO crest.financial_events(business_id,group_id,event_sequence,owner_settlement_id,period_id,period_generation,effective_on,time_zone,template,template_version) VALUES(requested_business,group_id,1,s.id,period.period_id,period.generation,actual_on,auth->>'timezone','P31',1) RETURNING id INTO event_id;
 INSERT INTO crest.owner_custody_movements(business_id,event_id,channel_id,channel_version_id,account_id,owner_actor_id,direction,cause,flow,cents,evidence_id) VALUES(requested_business,event_id,v.channel_id,v.id,v.account_id,v.owner_actor_id,'decrease','owner_reimbursement',flow,gross,external_id) RETURNING id INTO movement;
 INSERT INTO crest.owner_custody_consumptions(business_id,movement_id,lot_id,offset_cents,cents) SELECT requested_business,movement,(item->>'lotId')::uuid,(item->>'offsetCents')::bigint,(item->>'cents')::bigint FROM jsonb_array_elements(custody_slices) item;
 INSERT INTO crest.owner_obligation_consumptions(business_id,settlement_id,obligation_id,offset_cents,cents) SELECT requested_business,s.id,(item->>'obligationId')::uuid,(item->>'offsetCents')::bigint,(item->>'cents')::bigint FROM jsonb_array_elements(obligation_slices) item;
 INSERT INTO crest.journal_entries(business_id,event_id,entry_sequence) VALUES(requested_business,event_id,1) RETURNING id INTO journal;
 INSERT INTO crest.journal_lines(business_id,entry_id,account_id,fixed_mapping_id,purpose,debit_cents,credit_cents) VALUES(requested_business,journal,mapping.account_id,mapping.id,'owner_repayment',gross,0);
 INSERT INTO crest.journal_lines(business_id,entry_id,account_id,custody_movement_id,purpose,debit_cents,credit_cents) VALUES(requested_business,journal,v.account_id,movement,'owner_repayment_custody',0,gross);
 receipt:=crest_private.owner_repayment_snapshot(s);
 INSERT INTO crest_private.audit_events(business_id,operation_id,actor_id,created_by,entity_kind,entity_id,entity_version,action,reason,delta,origin) VALUES(requested_business,requested_operation,expected_actor,expected_actor,'owner_settlements',s.id,1,'record',reason,jsonb_build_object('schemaVersion',1,'before',NULL,'after',receipt),'manual');
 UPDATE crest_private.operations SET state='committed',result_schema_version=1,result=receipt WHERE business_id=requested_business AND operation_id=requested_operation;
 RETURN jsonb_build_object('state','committed','receipt',receipt);
END $post$;
REVOKE ALL ON FUNCTION crest_commands.reimburse_fictional_owner(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,bigint,date,text,jsonb,jsonb,jsonb,text,jsonb) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
SET LOCAL ROLE crest_schema_owner;
CREATE POLICY repayment_retirement_audit_read ON crest_private.audit_events FOR SELECT TO crest_finance_account_owner USING(entity_kind='operations' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid);
CREATE POLICY repayment_retirement_audit_append ON crest_private.audit_events FOR INSERT TO crest_finance_account_owner WITH CHECK(entity_kind='operations' AND action='retire' AND entity_version=1 AND origin='manual' AND import_row_id IS NULL AND reason IS NOT NULL AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND created_by=actor_id);
RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.retire_fictional_owner_repayment(
 credential_hash bytea,expected_session uuid,expected_actor uuid,expected_issuer text,expected_subject uuid,expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,
 review_epoch uuid,original_operation uuid,original_epoch uuid,original_settlement uuid,review_reason text
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $retire$
DECLARE existing jsonb;receipt jsonb;digest text;claimed uuid;BEGIN
 IF review_reason IS NULL OR char_length(review_reason) NOT BETWEEN 1 AND 1000 OR review_reason<>btrim(review_reason) OR review_reason~'[[:cntrl:]]' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_REPAYMENT_REVIEW_REQUIRED';END IF;
 PERFORM crest_commands.lock_financial_retirement_authority($1,$2,$3,$4,$5,$6,$7,$8,$9);
 existing:=crest_commands.lookup_fictional_owner_repayment($1,$2,$3,$4,$5,$6,$7,$8,$11,$10,$12);
 IF existing->>'state'<>'absent' THEN RETURN existing;END IF;
 receipt:=jsonb_build_object('schemaVersion',1,'businessId',requested_business,'operationId',original_operation,'settlementId',original_settlement,'originalEpoch',original_epoch,'reviewEpoch',review_epoch,'reason',review_reason);
 digest:=encode(sha256(convert_to((receipt||jsonb_build_object('actorId',expected_actor))::text,'UTF8')),'hex');
 INSERT INTO crest_private.operations(business_id,operation_id,actor_id,command_type,schema_version,recovery_epoch,payload_hash,created_by,origin) VALUES(requested_business,original_operation,expected_actor,'finance.owner.reimburse.retire',1,review_epoch,digest,expected_actor,'manual') ON CONFLICT(business_id,operation_id) DO NOTHING RETURNING id INTO claimed;
 IF claimed IS NULL THEN PERFORM crest_commands.lock_financial_retirement_authority($1,$2,$3,$4,$5,$6,$7,$8,$9);existing:=crest_commands.lookup_fictional_owner_repayment($1,$2,$3,$4,$5,$6,$7,$8,$11,$10,$12);IF existing->>'state'<>'absent' THEN RETURN existing;END IF;RETURN jsonb_build_object('state','conflict','reason','operation');END IF;
 INSERT INTO crest_private.audit_events(business_id,operation_id,actor_id,created_by,entity_kind,entity_id,entity_version,action,reason,delta,origin) VALUES(requested_business,original_operation,expected_actor,expected_actor,'operations',claimed,1,'retire',review_reason,jsonb_build_object('schemaVersion',1,'before',NULL,'after',receipt),'manual');
 UPDATE crest_private.operations SET state='committed',result_schema_version=1,result=receipt WHERE business_id=requested_business AND operation_id=original_operation;
 RETURN jsonb_build_object('state','retired','receipt',receipt);
END $retire$;
REVOKE ALL ON FUNCTION crest_commands.retire_fictional_owner_repayment(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,text) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
DO $sources$ DECLARE definition text;needle text:='FOR receipt_event IN SELECT m.event_id FROM crest.owner_custody_movements m WHERE m.business_id=business AND m.cause=''cost'' LOOP PERFORM crest_private.verify_owner_custody_same_day_expense(business,receipt_event);END LOOP;';BEGIN
 SELECT pg_get_functiondef(p.oid) INTO definition FROM pg_proc p WHERE p.oid='crest_private.verify_owner_custody_sources(uuid)'::regprocedure AND p.proowner='crest_finance_integrity_owner'::regrole AND p.prosecdef;
 IF definition IS NULL OR strpos(definition,needle)=0 OR strpos(definition,'m.cause NOT IN(''opening'',''receipt'',''cost'')')=0 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_REPAYMENT_CUSTODY_BASELINE_REQUIRED';END IF;
 definition:=replace(definition,'m.cause NOT IN(''opening'',''receipt'',''cost'')','m.cause NOT IN(''opening'',''receipt'',''cost'',''owner_reimbursement'')');
 EXECUTE replace(definition,needle,needle||'
 FOR receipt_event IN SELECT m.event_id FROM crest.owner_custody_movements m WHERE m.business_id=business AND m.cause=''owner_reimbursement'' LOOP PERFORM crest_private.verify_owner_repayment(business,receipt_event);END LOOP;');
END $sources$;
ALTER FUNCTION crest_private.verify_finance_event_posting(uuid,uuid) RENAME TO verify_finance_event_before_owner_settlement;
CREATE FUNCTION crest_private.verify_finance_event_posting(requested_business uuid,requested_event uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $dispatch$
BEGIN IF EXISTS(SELECT FROM crest.financial_events WHERE business_id=$1 AND id=$2 AND owner_settlement_id IS NOT NULL) THEN PERFORM crest_private.verify_owner_repayment($1,$2);ELSE PERFORM crest_private.verify_finance_event_before_owner_settlement($1,$2);END IF;END $dispatch$;
REVOKE ALL ON FUNCTION crest_private.verify_finance_event_posting(uuid,uuid) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.lookup_fictional_owner_repayment(
 credential_hash bytea,expected_session uuid,expected_actor uuid,expected_issuer text,expected_subject uuid,expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,
 original_epoch uuid,original_operation uuid,original_settlement uuid
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $lookup$
DECLARE saved record;s crest.owner_settlements;retained jsonb;BEGIN
 IF original_epoch IS NULL OR original_operation IS NULL OR original_settlement IS NULL THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_REPAYMENT_REVIEW_REQUIRED';END IF;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 PERFORM set_config('crest.business_id',requested_business::text,true),set_config('crest.actor_id',expected_actor::text,true),set_config('crest.operation_id',original_operation::text,true);
 SELECT * INTO saved FROM crest_private.operations WHERE business_id=requested_business AND operation_id=original_operation AND actor_id=expected_actor AND command_type IN('finance.owner.reimburse','finance.owner.reimburse.retire') AND state='committed';
 IF NOT FOUND THEN RETURN jsonb_build_object('state','absent');END IF;
 IF saved.command_type='finance.owner.reimburse.retire' THEN
 IF(saved.result->>'originalEpoch',saved.result->>'settlementId') IS DISTINCT FROM(original_epoch::text,original_settlement::text) THEN RETURN jsonb_build_object('state','conflict','reason','operation');END IF;
 SELECT a.delta INTO retained FROM crest_private.audit_events a WHERE(a.business_id,a.operation_id,a.actor_id,a.entity_kind,a.entity_id,a.action,a.reason)=(requested_business,original_operation,expected_actor,'operations',saved.id,'retire',saved.result->>'reason');
 IF saved.result->>'reviewEpoch' IS DISTINCT FROM saved.recovery_epoch::text OR saved.payload_hash IS DISTINCT FROM encode(sha256(convert_to((saved.result||jsonb_build_object('actorId',expected_actor))::text,'UTF8')),'hex') OR retained IS DISTINCT FROM jsonb_build_object('schemaVersion',1,'before',NULL,'after',saved.result) OR EXISTS(SELECT FROM crest.owner_settlements WHERE business_id=requested_business AND operation_id=original_operation)
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_REPAYMENT_RETIREMENT_REQUIRED';END IF;
 RETURN jsonb_build_object('state','retired','receipt',saved.result);END IF;
 SELECT * INTO s FROM crest.owner_settlements WHERE business_id=requested_business AND operation_id=original_operation;
 IF (saved.recovery_epoch,s.id) IS DISTINCT FROM(original_epoch,original_settlement) THEN RETURN jsonb_build_object('state','conflict','reason','operation');END IF;
 IF saved.result IS DISTINCT FROM crest_private.owner_repayment_snapshot(s) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_REPAYMENT_SOURCE_REQUIRED';END IF;
 RETURN jsonb_build_object('state','committed','receipt',saved.result);
END $lookup$;
REVOKE ALL ON FUNCTION crest_commands.lookup_fictional_owner_repayment(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
