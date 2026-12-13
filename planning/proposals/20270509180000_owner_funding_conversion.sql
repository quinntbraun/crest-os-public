-- HELD ACCOUNTING26.3a. Explicit contributed-capital -> evidenced owner payable.
-- Technical decisions: planning/OWNER_FUNDING_CORRECTION_DESIGN.md.
-- No adoption, runtime grant, inverse writer, cash movement or second expense.
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
CREATE TABLE crest.owner_funding_corrections(
 id uuid PRIMARY KEY,business_id uuid NOT NULL,owner_actor_id uuid NOT NULL,
 kind text NOT NULL CHECK(kind='contribution_to_obligation'),actual_on date NOT NULL CHECK(isfinite(actual_on)),
 contribution_account_id uuid NOT NULL,payable_mapping_id uuid NOT NULL,payable_account_id uuid NOT NULL,
 cents bigint NOT NULL CHECK(cents>0),result_obligation_id uuid NOT NULL,selected_slices jsonb NOT NULL,
 evidence jsonb NOT NULL CHECK(jsonb_typeof(evidence)='object' AND evidence?&ARRAY['reference','sha256'] AND evidence-ARRAY['reference','sha256']='{}'::jsonb AND jsonb_typeof(evidence->'reference')='string' AND char_length(evidence->>'reference')>=1 AND char_length(evidence->>'reference')<=1000 AND evidence->>'reference'=btrim(evidence->>'reference') AND evidence->>'reference'!~'[[:cntrl:]]' AND jsonb_typeof(evidence->'sha256')='string' AND evidence->>'sha256'~'^[0-9a-f]{64}$'),reason text NOT NULL CHECK(char_length(reason)>=1 AND char_length(reason)<=1000 AND reason=btrim(reason) AND reason!~'[[:cntrl:]]'),
 confirmed boolean NOT NULL CHECK(confirmed),operation_id uuid NOT NULL,created_by uuid NOT NULL,
 created_at timestamptz NOT NULL DEFAULT clock_timestamp() CHECK(isfinite(created_at)),
 UNIQUE(business_id,id),UNIQUE(business_id,operation_id),UNIQUE(business_id,result_obligation_id),
 CHECK(contribution_account_id<>payable_account_id),
 FOREIGN KEY(business_id,owner_actor_id) REFERENCES crest.memberships(business_id,actor_id),
 FOREIGN KEY(business_id,contribution_account_id) REFERENCES crest.accounts(business_id,id),
 FOREIGN KEY(business_id,payable_account_id) REFERENCES crest.accounts(business_id,id),
 FOREIGN KEY(business_id,payable_mapping_id) REFERENCES crest.account_mapping_versions(business_id,id),
 FOREIGN KEY(business_id,result_obligation_id) REFERENCES crest.owner_obligations(business_id,id) DEFERRABLE INITIALLY DEFERRED);
ALTER TABLE crest.owner_obligations ALTER COLUMN source_funding_split_id DROP NOT NULL;
ALTER TABLE crest.owner_obligations ADD COLUMN source_correction_id uuid;
ALTER TABLE crest.owner_obligations ADD FOREIGN KEY(business_id,source_correction_id) REFERENCES crest.owner_funding_corrections(business_id,id);
ALTER TABLE crest.owner_obligations ADD UNIQUE(business_id,source_correction_id);
ALTER TABLE crest.owner_obligations ADD CHECK(num_nonnulls(source_funding_split_id,source_correction_id)=1);
ALTER TABLE crest.owner_contribution_movements ALTER COLUMN source_consumption_id DROP NOT NULL;
ALTER TABLE crest.owner_contribution_movements ADD COLUMN source_correction_id uuid;
ALTER TABLE crest.owner_contribution_movements ADD COLUMN obligation_offset_cents bigint CHECK(obligation_offset_cents>=0);
ALTER TABLE crest.owner_contribution_movements ADD FOREIGN KEY(business_id,source_correction_id) REFERENCES crest.owner_funding_corrections(business_id,id);
ALTER TABLE crest.owner_contribution_movements DROP CONSTRAINT owner_contribution_movements_kind_check;
ALTER TABLE crest.owner_contribution_movements ADD CHECK(
 (kind='capital_return' AND source_consumption_id IS NOT NULL AND source_correction_id IS NULL AND obligation_offset_cents IS NULL)
 OR(kind='conversion' AND source_consumption_id IS NULL AND source_correction_id IS NOT NULL AND obligation_offset_cents IS NOT NULL));
ALTER TABLE crest.financial_events ADD COLUMN owner_funding_correction_id uuid;
ALTER TABLE crest.financial_events ADD FOREIGN KEY(business_id,owner_funding_correction_id) REFERENCES crest.owner_funding_corrections(business_id,id);
ALTER TABLE crest.financial_events ADD UNIQUE(business_id,owner_funding_correction_id);
ALTER TABLE crest.owner_funding_corrections ENABLE ROW LEVEL SECURITY;
ALTER TABLE crest.owner_funding_corrections FORCE ROW LEVEL SECURITY;
CREATE TRIGGER owner_funding_correction_retained BEFORE UPDATE OR DELETE OR TRUNCATE ON crest.owner_funding_corrections FOR EACH STATEMENT EXECUTE FUNCTION crest_private.reject_command_history_removal();
GRANT SELECT ON crest.owner_funding_corrections TO crest_finance_integrity_owner;
CREATE POLICY funding_correction_integrity_read ON crest.owner_funding_corrections FOR SELECT TO crest_finance_integrity_owner USING(true);
GRANT SELECT,INSERT ON crest.owner_funding_corrections TO crest_finance_account_owner;
CREATE POLICY funding_correction_owner_read ON crest.owner_funding_corrections FOR SELECT TO crest_finance_account_owner USING(business_id=nullif(current_setting('crest.business_id',true),'')::uuid);
DO $policies$ DECLARE relation text;BEGIN
 FOREACH relation IN ARRAY ARRAY['owner_funding_corrections','owner_obligations','owner_contribution_movements','financial_events','atomic_finance_groups','journal_entries','journal_lines'] LOOP
 EXECUTE format('CREATE POLICY funding_conversion_append ON crest.%I FOR INSERT TO crest_finance_account_owner WITH CHECK(business_id=nullif(current_setting(''crest.business_id'',true),'''')::uuid AND EXISTS(SELECT FROM crest_private.operations o WHERE o.business_id=%I.business_id AND o.operation_id=nullif(current_setting(''crest.operation_id'',true),'''')::uuid AND o.actor_id=nullif(current_setting(''crest.actor_id'',true),'''')::uuid AND o.command_type=''finance.owner.funding_correct'' AND o.state=''pending''))',relation,relation);
 END LOOP;
END $policies$;
CREATE POLICY funding_correction_operation_read ON crest_private.operations FOR SELECT TO crest_finance_account_owner USING(command_type='finance.owner.funding_correct' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
CREATE POLICY funding_correction_operation_claim ON crest_private.operations FOR INSERT TO crest_finance_account_owner WITH CHECK(command_type='finance.owner.funding_correct' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND created_by=actor_id AND state='pending' AND schema_version=1 AND origin='manual' AND import_row_id IS NULL);
CREATE POLICY funding_correction_operation_finish ON crest_private.operations FOR UPDATE TO crest_finance_account_owner USING(command_type='finance.owner.funding_correct' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND state='pending') WITH CHECK(command_type='finance.owner.funding_correct' AND state='committed' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
CREATE POLICY funding_correction_operation_integrity ON crest_private.operations FOR SELECT TO crest_finance_integrity_owner USING(command_type='finance.owner.funding_correct');
CREATE POLICY funding_correction_audit_integrity ON crest_private.audit_events FOR SELECT TO crest_finance_integrity_owner USING(entity_kind='owner_funding_corrections');
CREATE POLICY funding_correction_audit_append ON crest_private.audit_events FOR INSERT TO crest_finance_account_owner WITH CHECK(entity_kind='owner_funding_corrections' AND action='record' AND entity_version=1 AND origin='manual' AND import_row_id IS NULL AND reason IS NOT NULL AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND created_by=actor_id);
DO $typed$ DECLARE expression text;ids text;BEGIN
 SELECT pg_get_expr(conbin,conrelid) INTO expression FROM pg_constraint WHERE conrelid='crest.financial_events'::regclass AND conname='finance_event_typed_source';
 IF expression IS NULL OR strpos(expression,'owner_settlement_id')=0 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='FUNDING_CORRECTION_BASELINE_REQUIRED';END IF;
 SELECT string_agg(quote_ident(attname),',' ORDER BY attname) INTO ids FROM pg_attribute WHERE attrelid='crest.financial_events'::regclass AND attnum>0 AND NOT attisdropped AND attname NOT IN('business_id','group_id','period_id','owner_funding_correction_id') AND attname LIKE '%_id';
 ALTER TABLE crest.financial_events DROP CONSTRAINT finance_event_typed_source;
 EXECUTE format('ALTER TABLE crest.financial_events ADD CONSTRAINT finance_event_typed_source CHECK((((%s) AND owner_funding_correction_id IS NULL) OR(owner_funding_correction_id IS NOT NULL AND template=''P21'' AND template_version=3 AND zero_effect_reason IS NULL AND num_nonnulls(%s)=0)) IS TRUE)',expression,ids);
 SELECT pg_get_expr(conbin,conrelid) INTO expression FROM pg_constraint WHERE conrelid='crest.financial_events'::regclass AND conname='financial_events_template_version_check';
 IF expression IS NULL THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='FUNDING_CORRECTION_VERSION_REQUIRED';END IF;
 ALTER TABLE crest.financial_events DROP CONSTRAINT financial_events_template_version_check;
 EXECUTE format('ALTER TABLE crest.financial_events ADD CONSTRAINT financial_events_template_version_check CHECK(((%s) OR(template=''P21'' AND template_version=3 AND owner_funding_correction_id IS NOT NULL)) IS TRUE)',expression);
 SELECT pg_get_expr(conbin,conrelid) INTO expression FROM pg_constraint WHERE conrelid='crest.journal_lines'::regclass AND conname='finance_journal_line_typed_source';
 IF expression IS NULL OR strpos(expression,'owner_capital_return')=0 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='FUNDING_CORRECTION_JOURNAL_REQUIRED';END IF;
 SELECT string_agg(quote_ident(attname),',' ORDER BY attname) INTO ids FROM pg_attribute WHERE attrelid='crest.journal_lines'::regclass AND attnum>0 AND NOT attisdropped AND attname NOT IN('business_id','entry_id','account_id','fixed_mapping_id') AND attname LIKE '%_id';
 ALTER TABLE crest.journal_lines DROP CONSTRAINT finance_journal_line_typed_source;
 EXECUTE format('ALTER TABLE crest.journal_lines ADD CONSTRAINT finance_journal_line_typed_source CHECK(((%s) OR(fixed_mapping_id IS NOT NULL AND num_nonnulls(%s)=0 AND ((purpose=''owner_correction_capital'' AND debit_cents>0 AND credit_cents=0) OR(purpose=''owner_correction_payable'' AND debit_cents=0 AND credit_cents>0)))) IS TRUE)',expression,ids);
END $typed$;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
GRANT CREATE ON SCHEMA crest_private,crest_commands TO crest_finance_account_owner;
RESET ROLE;
SET LOCAL ROLE crest_finance_integrity_owner;
-- Freeze old v1 fee source hashes across the newly nullable event pointer.
DO $fee$ DECLARE definition text;needle text:='(to_jsonb(e)-''owner_settlement_id'')';BEGIN
 SELECT pg_get_functiondef(p.oid) INTO definition FROM pg_proc p WHERE p.oid='crest_private.embedded_fee_line(uuid,uuid,uuid)'::regprocedure AND p.proowner='crest_finance_integrity_owner'::regrole;
 IF definition IS NULL OR strpos(definition,needle)=0 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='FUNDING_CORRECTION_FEE_BASELINE_REQUIRED';END IF;
 EXECUTE replace(definition,needle,'(to_jsonb(e)-''owner_settlement_id''-''owner_funding_correction_id'')');
END $fee$;
CREATE FUNCTION crest_private.owner_correction_selected_contributions(value jsonb)
RETURNS TABLE(contribution_lot_id uuid,offset_cents bigint,cents bigint,obligation_offset_cents bigint)
LANGUAGE sql IMMUTABLE SET search_path=pg_catalog,pg_temp AS $slices$
 SELECT (item.value->>'contributionLotId')::uuid,(item.value->>'offsetCents')::bigint,(item.value->>'cents')::bigint,
 coalesce(sum((item.value->>'cents')::numeric) OVER(ORDER BY item.ordinality ROWS BETWEEN UNBOUNDED PRECEDING AND 1 PRECEDING),0)::bigint
 FROM jsonb_array_elements(value) WITH ORDINALITY item;
$slices$;
CREATE FUNCTION crest_private.owner_funding_correction_snapshot(c crest.owner_funding_corrections) RETURNS jsonb
LANGUAGE sql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on AS $snapshot$
 SELECT jsonb_build_object('schemaVersion',1,'kind',c.kind,'businessId',c.business_id,'operationId',c.operation_id,'correctionId',c.id,'ownerId',c.owner_actor_id,'eventId',e.id,'actualOn',to_char(c.actual_on,'YYYY-MM-DD'),'cents',c.cents::text,'contributionAccountId',c.contribution_account_id,'payableMappingId',c.payable_mapping_id,'payableAccountId',c.payable_account_id,'obligationId',c.result_obligation_id,'selectedSlices',c.selected_slices,'evidence',c.evidence,'reason',c.reason,'confirmed',c.confirmed)
 FROM crest.financial_events e WHERE(e.business_id,e.owner_funding_correction_id)=(c.business_id,c.id);
$snapshot$;
REVOKE ALL ON FUNCTION crest_private.owner_correction_selected_contributions(jsonb),crest_private.owner_funding_correction_snapshot(crest.owner_funding_corrections) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.owner_correction_selected_contributions(jsonb),crest_private.owner_funding_correction_snapshot(crest.owner_funding_corrections) TO crest_finance_account_owner;
-- Preserve the existing return-source checks, but restrict their source branch
-- to return rows. Its shared nonoverlap check still sees every movement kind.
DO $returns$ DECLARE definition text;needle text:='WHERE m.business_id=business AND(';BEGIN
 SELECT pg_get_functiondef(p.oid) INTO definition FROM pg_proc p WHERE p.oid='crest_private.verify_owner_contribution_movements(uuid)'::regprocedure AND p.proowner='crest_finance_integrity_owner'::regrole;
 IF definition IS NULL OR strpos(definition,needle)=0 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='FUNDING_CONTRIBUTION_CAPACITY_BASELINE_REQUIRED';END IF;
 EXECUTE replace(definition,needle,'WHERE m.business_id=business AND m.kind=''capital_return'' AND(');
END $returns$;
CREATE FUNCTION crest_private.verify_owner_funding_correction(business uuid,event uuid) RETURNS void
LANGUAGE plpgsql SET search_path=pg_catalog,pg_temp SET row_security=on AS $verify$
DECLARE c crest.owner_funding_corrections;e crest.financial_events;g crest.atomic_finance_groups;o crest.owner_obligations;journal uuid;receipt jsonb;BEGIN
 SELECT * INTO STRICT e FROM crest.financial_events WHERE business_id=$1 AND id=$2;
 SELECT * INTO STRICT c FROM crest.owner_funding_corrections WHERE business_id=$1 AND id=e.owner_funding_correction_id;
 SELECT * INTO STRICT g FROM crest.atomic_finance_groups WHERE business_id=$1 AND id=e.group_id;
 SELECT * INTO STRICT o FROM crest.owner_obligations WHERE business_id=$1 AND id=c.result_obligation_id;
 IF crest_private.owner_repayment_slices(c.selected_slices,'contributionLotId')<>c.cents
 OR(c.kind,e.template,e.template_version,e.event_sequence,e.effective_on) IS DISTINCT FROM('contribution_to_obligation'::text,'P21'::text,3,1,c.actual_on)
 OR(c.operation_id,c.created_by) IS DISTINCT FROM(g.operation_id,g.created_by) OR c.actual_on>(e.posted_at AT TIME ZONE e.time_zone)::date
 OR(o.owner_actor_id,o.account_id,o.cents,o.event_id,o.source_correction_id) IS DISTINCT FROM(c.owner_actor_id,c.payable_account_id,c.cents,e.id,c.id) OR o.source_funding_split_id IS NOT NULL
 OR NOT EXISTS(SELECT FROM crest.account_mapping_versions m JOIN crest.accounts a ON(a.business_id,a.id)=(m.business_id,m.account_id) WHERE(m.business_id,m.id,m.account_id,m.purpose)=(business,c.payable_mapping_id,c.payable_account_id,'due_owner') AND m.effective_from<=c.actual_on AND crest_private.fixed_finance_mapping_matches('due_owner',a))
 OR EXISTS(SELECT FROM crest.money_movements WHERE business_id=business AND event_id=e.id)
 OR EXISTS(SELECT FROM crest.owner_custody_movements WHERE business_id=business AND event_id=e.id)
 OR (SELECT count(*) FROM crest.owner_contribution_movements m WHERE(m.business_id,m.source_correction_id)=(business,c.id))<>jsonb_array_length(c.selected_slices)
 OR EXISTS(SELECT FROM crest_private.owner_correction_selected_contributions(c.selected_slices) s
 LEFT JOIN crest.owner_contribution_lots l ON(l.business_id,l.id)=(business,s.contribution_lot_id)
 LEFT JOIN crest.owner_funding_splits f ON(f.business_id,f.id)=(l.business_id,l.source_funding_split_id)
 LEFT JOIN crest.account_mapping_versions fm ON(fm.business_id,fm.id)=(f.business_id,f.mapping_id)
 LEFT JOIN crest.accounts a ON(a.business_id,a.id)=(l.business_id,l.account_id)
 LEFT JOIN crest.financial_events oe ON(oe.business_id,oe.id)=(l.business_id,l.event_id)
 LEFT JOIN crest.atomic_finance_groups og ON(og.business_id,og.id)=(oe.business_id,oe.group_id)
 WHERE l.id IS NULL OR f.id IS NULL OR fm.id IS NULL OR a.id IS NULL OR oe.id IS NULL OR og.id IS NULL
 OR(l.owner_actor_id,l.account_id,l.event_id,l.cents) IS DISTINCT FROM(c.owner_actor_id,c.contribution_account_id,f.event_id,f.personal_cents)
 OR(f.personal_kind,fm.purpose,fm.account_id) IS DISTINCT FROM('contribution'::text,'owner_contribution'::text,l.account_id)
 OR NOT crest_private.fixed_finance_mapping_matches('owner_contribution',a)
 OR s.offset_cents::numeric+s.cents::numeric>l.cents OR(oe.effective_on,og.commit_sequence,oe.event_sequence)>=(e.effective_on,g.commit_sequence,e.event_sequence)
 OR NOT EXISTS(SELECT FROM crest.owner_contribution_movements m WHERE(m.business_id,m.source_correction_id,m.contribution_lot_id,m.event_id,m.owner_actor_id,m.account_id,m.kind,m.offset_cents,m.cents,m.obligation_offset_cents)=(business,c.id,l.id,e.id,c.owner_actor_id,c.contribution_account_id,'conversion',s.offset_cents,s.cents,s.obligation_offset_cents) AND m.source_consumption_id IS NULL))
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_FUNDING_CORRECTION_SOURCE_REQUIRED';END IF;
 PERFORM crest_private.verify_owner_contribution_movements(business);
 SELECT id INTO STRICT journal FROM crest.journal_entries WHERE business_id=business AND event_id=e.id;
 IF(SELECT count(*) FROM crest.journal_lines WHERE business_id=business AND entry_id=journal)<>(SELECT count(DISTINCT f.mapping_id)+1 FROM crest_private.owner_correction_selected_contributions(c.selected_slices) s JOIN crest.owner_contribution_lots l ON(l.business_id,l.id)=(business,s.contribution_lot_id) JOIN crest.owner_funding_splits f ON(f.business_id,f.id)=(l.business_id,l.source_funding_split_id))
 OR NOT EXISTS(SELECT FROM crest.journal_lines WHERE business_id=business AND entry_id=journal AND purpose='owner_correction_payable' AND account_id=c.payable_account_id AND fixed_mapping_id=c.payable_mapping_id AND debit_cents=0 AND credit_cents=c.cents)
 OR EXISTS(SELECT FROM(SELECT f.mapping_id,sum(s.cents::numeric) AS amount FROM crest_private.owner_correction_selected_contributions(c.selected_slices) s JOIN crest.owner_contribution_lots l ON(l.business_id,l.id)=(business,s.contribution_lot_id) JOIN crest.owner_funding_splits f ON(f.business_id,f.id)=(l.business_id,l.source_funding_split_id) GROUP BY f.mapping_id) expected WHERE NOT EXISTS(SELECT FROM crest.journal_lines j WHERE(j.business_id,j.entry_id,j.account_id,j.fixed_mapping_id,j.purpose)=(business,journal,c.contribution_account_id,expected.mapping_id,'owner_correction_capital') AND j.debit_cents=expected.amount AND j.credit_cents=0))
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_FUNDING_CORRECTION_JOURNAL_REQUIRED';END IF;
 receipt:=crest_private.owner_funding_correction_snapshot(c);
 IF NOT EXISTS(SELECT FROM crest_private.operations op JOIN crest_private.audit_events a ON(a.business_id,a.operation_id,a.actor_id)=(op.business_id,op.operation_id,op.actor_id) JOIN crest.accounting_periods p ON(p.business_id,p.id)=(e.business_id,e.period_id)
 WHERE(op.business_id,op.operation_id,op.actor_id,op.command_type,op.state,op.recovery_epoch)=(business,c.operation_id,c.created_by,'finance.owner.funding_correct','committed',g.recovery_epoch)
 AND op.result=receipt AND op.payload_hash=encode(sha256(convert_to(jsonb_build_array('finance.owner.funding_correct',1,business,c.created_by,g.recovery_epoch,c.id,c.result_obligation_id,c.payable_mapping_id,c.actual_on,c.selected_slices,c.evidence,c.reason,true)::text,'UTF8')),'hex')
 AND(a.entity_kind,a.entity_id,a.entity_version,a.action,a.reason)=('owner_funding_corrections',c.id,1,'record',c.reason) AND a.delta=jsonb_build_object('schemaVersion',1,'before',NULL,'after',receipt)
 AND p.time_zone=e.time_zone AND e.effective_on BETWEEN p.starts_on AND p.through_on AND e.period_generation=coalesce((SELECT max(generation) FROM crest.accounting_period_locks WHERE business_id=business AND period_id=p.id),0))
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_FUNDING_CORRECTION_AUDIT_REQUIRED';END IF;
END $verify$;
REVOKE ALL ON FUNCTION crest_private.verify_owner_funding_correction(uuid,uuid) FROM PUBLIC;
CREATE FUNCTION crest_private.check_owner_funding_correction_row() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $row$
DECLARE event uuid;correction uuid;BEGIN
 correction:=CASE WHEN TG_TABLE_NAME='owner_funding_corrections' THEN NEW.id ELSE nullif(to_jsonb(NEW)->>'source_correction_id','')::uuid END;
 IF correction IS NOT NULL THEN SELECT id INTO event FROM crest.financial_events WHERE business_id=NEW.business_id AND owner_funding_correction_id=correction;PERFORM crest_private.verify_owner_funding_correction(NEW.business_id,event);END IF;RETURN NULL;
END $row$;
REVOKE ALL ON FUNCTION crest_private.check_owner_funding_correction_row() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.check_owner_funding_correction_row() TO crest_schema_owner;
CREATE OR REPLACE FUNCTION crest_private.verify_owner_funding_row() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $row$
BEGIN IF to_jsonb(NEW)->>'source_correction_id' IS NOT NULL THEN PERFORM crest_private.verify_owner_funding_correction(NEW.business_id,NEW.event_id);ELSE PERFORM crest_private.verify_mixed_owner_expense(NEW.business_id,NEW.event_id);END IF;RETURN NULL;END $row$;
ALTER FUNCTION crest_private.verify_finance_event_posting(uuid,uuid) RENAME TO verify_finance_event_before_funding_correction;
CREATE FUNCTION crest_private.verify_finance_event_posting(requested_business uuid,requested_event uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $dispatch$
BEGIN IF EXISTS(SELECT FROM crest.financial_events WHERE business_id=$1 AND id=$2 AND owner_funding_correction_id IS NOT NULL) THEN PERFORM crest_private.verify_owner_funding_correction($1,$2);ELSE PERFORM crest_private.verify_finance_event_before_funding_correction($1,$2);END IF;END $dispatch$;
REVOKE ALL ON FUNCTION crest_private.verify_finance_event_posting(uuid,uuid) FROM PUBLIC;
RESET ROLE;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.correct_fictional_contribution_to_owner_payable(
 credential_hash bytea,expected_session uuid,expected_actor uuid,expected_issuer text,expected_subject uuid,expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,
 expected_epoch uuid,requested_operation uuid,requested_correction uuid,requested_obligation uuid,requested_payable_mapping uuid,
 correction_on date,selected_slices jsonb,correction_evidence jsonb,correction_reason text,confirmed boolean
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $post$
DECLARE auth jsonb;digest text;claimed uuid;saved record;gross bigint;owner_id uuid;capital_account uuid;payable crest.account_mapping_versions;period record;c crest.owner_funding_corrections;group_id uuid;event_id uuid;journal uuid;receipt jsonb;BEGIN
 IF requested_operation IS NULL OR requested_correction IS NULL OR requested_obligation IS NULL OR requested_payable_mapping IS NULL OR correction_on IS NULL OR correction_on<DATE '1900-01-01' OR correction_on>DATE '9999-12-31' OR confirmed IS DISTINCT FROM true
 OR correction_reason IS NULL OR char_length(correction_reason) NOT BETWEEN 1 AND 1000 OR correction_reason<>btrim(correction_reason) OR correction_reason~'[[:cntrl:]]'
 OR jsonb_typeof(correction_evidence) IS DISTINCT FROM 'object' OR NOT correction_evidence?&ARRAY['reference','sha256'] OR correction_evidence-ARRAY['reference','sha256']<>'{}'::jsonb
 OR jsonb_typeof(correction_evidence->'reference') IS DISTINCT FROM 'string' OR char_length(correction_evidence->>'reference') NOT BETWEEN 1 AND 1000 OR correction_evidence->>'reference'<>btrim(correction_evidence->>'reference') OR correction_evidence->>'reference'~'[[:cntrl:]]'
 OR jsonb_typeof(correction_evidence->'sha256') IS DISTINCT FROM 'string' OR correction_evidence->>'sha256'!~'^[0-9a-f]{64}$'
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_FUNDING_CORRECTION_REVIEW_REQUIRED';END IF;
 gross:=crest_private.owner_repayment_slices(selected_slices,'contributionLotId');
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);auth:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 PERFORM set_config('crest.business_id',requested_business::text,true),set_config('crest.actor_id',expected_actor::text,true),set_config('crest.operation_id',requested_operation::text,true);
 digest:=encode(sha256(convert_to(jsonb_build_array('finance.owner.funding_correct',1,requested_business,expected_actor,expected_epoch,requested_correction,requested_obligation,requested_payable_mapping,correction_on,selected_slices,correction_evidence,correction_reason,true)::text,'UTF8')),'hex');
 INSERT INTO crest_private.operations(business_id,operation_id,actor_id,command_type,schema_version,recovery_epoch,payload_hash,created_by,origin) VALUES(requested_business,requested_operation,expected_actor,'finance.owner.funding_correct',1,expected_epoch,digest,expected_actor,'manual') ON CONFLICT(business_id,operation_id) DO NOTHING RETURNING id INTO claimed;
 IF claimed IS NULL THEN SELECT op.* INTO saved FROM crest_private.operations op WHERE op.business_id=requested_business AND op.operation_id=requested_operation AND op.actor_id=expected_actor AND op.command_type='finance.owner.funding_correct' AND op.state='committed';IF NOT FOUND OR(saved.payload_hash,saved.recovery_epoch) IS DISTINCT FROM(digest,expected_epoch) THEN RETURN jsonb_build_object('state','conflict','reason','operation');END IF;PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);RETURN jsonb_build_object('state','committed','receipt',saved.result);END IF;
 PERFORM id FROM crest_private.finance_controls WHERE business_id=requested_business FOR UPDATE;IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='FINANCE_ACCOUNT_SETUP_REQUIRED';END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 IF correction_on>(clock_timestamp() AT TIME ZONE(auth->>'timezone'))::date THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_FUNDING_CORRECTION_DATE_REQUIRED';END IF;
 SELECT l.owner_actor_id,l.account_id INTO owner_id,capital_account FROM crest_private.owner_correction_selected_contributions(selected_slices) s JOIN crest.owner_contribution_lots l ON(l.business_id,l.id)=(requested_business,s.contribution_lot_id) ORDER BY s.obligation_offset_cents LIMIT 1;
 IF owner_id IS NULL OR capital_account IS NULL THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_FUNDING_CORRECTION_SOURCE_REQUIRED';END IF;
 SELECT * INTO STRICT payable FROM crest.account_mapping_versions WHERE business_id=requested_business AND id=crest_private.owner_funding_mapping(requested_business,'due_owner',correction_on);
 IF payable.id<>requested_payable_mapping THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_FUNDING_CORRECTION_MAPPING_REQUIRED';END IF;
 SELECT * INTO STRICT period FROM crest_private.require_open_accounting_period(requested_business,correction_on,auth->>'timezone');
 INSERT INTO crest.owner_funding_corrections(id,business_id,owner_actor_id,kind,actual_on,contribution_account_id,payable_mapping_id,payable_account_id,cents,result_obligation_id,selected_slices,evidence,reason,confirmed,operation_id,created_by)
 VALUES(requested_correction,requested_business,owner_id,'contribution_to_obligation',correction_on,capital_account,payable.id,payable.account_id,gross,requested_obligation,selected_slices,correction_evidence,correction_reason,true,requested_operation,expected_actor) RETURNING * INTO c;
 INSERT INTO crest.atomic_finance_groups(business_id,commit_sequence,recovery_epoch,created_by,operation_id) SELECT requested_business,coalesce(max(commit_sequence),0)+1,expected_epoch,expected_actor,requested_operation FROM crest.atomic_finance_groups WHERE business_id=requested_business RETURNING id INTO group_id;
 INSERT INTO crest.financial_events(business_id,group_id,event_sequence,owner_funding_correction_id,period_id,period_generation,effective_on,time_zone,template,template_version) VALUES(requested_business,group_id,1,c.id,period.period_id,period.generation,correction_on,auth->>'timezone','P21',3) RETURNING id INTO event_id;
 INSERT INTO crest.owner_obligations(id,business_id,event_id,owner_actor_id,account_id,cents,source_correction_id) VALUES(requested_obligation,requested_business,event_id,owner_id,payable.account_id,gross,c.id);
 INSERT INTO crest.owner_contribution_movements(business_id,contribution_lot_id,event_id,owner_actor_id,account_id,kind,offset_cents,cents,source_correction_id,obligation_offset_cents)
 SELECT requested_business,s.contribution_lot_id,event_id,owner_id,capital_account,'conversion',s.offset_cents,s.cents,c.id,s.obligation_offset_cents FROM crest_private.owner_correction_selected_contributions(selected_slices) s;
 INSERT INTO crest.journal_entries(business_id,event_id,entry_sequence) VALUES(requested_business,event_id,1) RETURNING id INTO journal;
 INSERT INTO crest.journal_lines(business_id,entry_id,account_id,fixed_mapping_id,purpose,debit_cents,credit_cents)
 SELECT requested_business,journal,capital_account,f.mapping_id,'owner_correction_capital',sum(s.cents::numeric)::bigint,0 FROM crest_private.owner_correction_selected_contributions(selected_slices) s JOIN crest.owner_contribution_lots l ON(l.business_id,l.id)=(requested_business,s.contribution_lot_id) JOIN crest.owner_funding_splits f ON(f.business_id,f.id)=(l.business_id,l.source_funding_split_id) GROUP BY f.mapping_id;
 INSERT INTO crest.journal_lines(business_id,entry_id,account_id,fixed_mapping_id,purpose,debit_cents,credit_cents) VALUES(requested_business,journal,payable.account_id,payable.id,'owner_correction_payable',0,gross);
 receipt:=crest_private.owner_funding_correction_snapshot(c);
 INSERT INTO crest_private.audit_events(business_id,operation_id,actor_id,created_by,entity_kind,entity_id,entity_version,action,reason,delta,origin) VALUES(requested_business,requested_operation,expected_actor,expected_actor,'owner_funding_corrections',c.id,1,'record',correction_reason,jsonb_build_object('schemaVersion',1,'before',NULL,'after',receipt),'manual');
 UPDATE crest_private.operations SET state='committed',result_schema_version=1,result=receipt WHERE business_id=requested_business AND operation_id=requested_operation;
 RETURN jsonb_build_object('state','committed','receipt',receipt);
END $post$;
CREATE FUNCTION crest_commands.lookup_fictional_owner_funding_correction(
 credential_hash bytea,expected_session uuid,expected_actor uuid,expected_issuer text,expected_subject uuid,expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,
 original_epoch uuid,original_operation uuid,original_correction uuid
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $lookup$
DECLARE saved record;c crest.owner_funding_corrections;receipt jsonb;BEGIN
 IF original_epoch IS NULL OR original_operation IS NULL OR original_correction IS NULL THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_FUNDING_CORRECTION_REVIEW_REQUIRED';END IF;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 PERFORM set_config('crest.business_id',requested_business::text,true),set_config('crest.actor_id',expected_actor::text,true),set_config('crest.operation_id',original_operation::text,true);
 SELECT * INTO saved FROM crest_private.operations op WHERE op.business_id=requested_business AND op.operation_id=original_operation AND op.actor_id=expected_actor AND op.command_type='finance.owner.funding_correct' AND op.state='committed';
 IF NOT FOUND THEN RETURN jsonb_build_object('state','absent');END IF;
 SELECT * INTO c FROM crest.owner_funding_corrections WHERE business_id=requested_business AND id=original_correction AND operation_id=original_operation;
 IF c.id IS NULL OR saved.recovery_epoch<>original_epoch THEN RETURN jsonb_build_object('state','conflict','reason','operation');END IF;
 receipt:=crest_private.owner_funding_correction_snapshot(c);IF saved.result IS DISTINCT FROM receipt THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_FUNDING_CORRECTION_ORIGINAL_REQUIRED';END IF;
 RETURN jsonb_build_object('state','committed','receipt',receipt);
END $lookup$;
REVOKE ALL ON FUNCTION crest_commands.correct_fictional_contribution_to_owner_payable(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,uuid,date,jsonb,jsonb,text,boolean),crest_commands.lookup_fictional_owner_funding_correction(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid) FROM PUBLIC;
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
REVOKE CREATE ON SCHEMA crest_private,crest_commands FROM crest_finance_account_owner;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
CREATE CONSTRAINT TRIGGER owner_funding_correction_complete AFTER INSERT ON crest.owner_funding_corrections DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION crest_private.check_owner_funding_correction_row();
CREATE CONSTRAINT TRIGGER owner_conversion_movement_complete AFTER INSERT ON crest.owner_contribution_movements DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION crest_private.check_owner_funding_correction_row();
RESET ROLE;
