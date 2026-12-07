-- HELD ACCOUNTING26.3a: unpaid owner payable -> contribution classification.
-- Converted origins restore the original contribution slices; direct origins
-- create only the selected new contribution. No cash or second business cost.
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
ALTER TABLE crest.owner_funding_corrections DROP CONSTRAINT owner_funding_corrections_kind_check;
ALTER TABLE crest.owner_funding_corrections ALTER COLUMN result_obligation_id DROP NOT NULL;
ALTER TABLE crest.owner_funding_corrections ALTER COLUMN payable_mapping_id DROP NOT NULL;
ALTER TABLE crest.owner_funding_corrections ADD COLUMN result_contribution_id uuid;
ALTER TABLE crest.owner_funding_corrections ADD COLUMN contribution_mapping_id uuid;
ALTER TABLE crest.owner_funding_corrections ADD COLUMN new_contribution_cents bigint NOT NULL DEFAULT 0 CHECK(new_contribution_cents>=0);
ALTER TABLE crest.owner_funding_corrections ADD FOREIGN KEY(business_id,result_contribution_id) REFERENCES crest.owner_contribution_lots(business_id,id) DEFERRABLE INITIALLY DEFERRED;
ALTER TABLE crest.owner_funding_corrections ADD FOREIGN KEY(business_id,contribution_mapping_id) REFERENCES crest.account_mapping_versions(business_id,id);
ALTER TABLE crest.owner_funding_corrections ADD UNIQUE(business_id,result_contribution_id);
ALTER TABLE crest.owner_funding_corrections ADD CHECK(((kind='contribution_to_obligation' AND result_obligation_id IS NOT NULL AND payable_mapping_id IS NOT NULL AND result_contribution_id IS NULL AND contribution_mapping_id IS NULL AND new_contribution_cents=0)
 OR(kind='obligation_to_contribution' AND result_obligation_id IS NULL AND payable_mapping_id IS NULL AND new_contribution_cents<=cents AND((new_contribution_cents=0 AND result_contribution_id IS NULL AND contribution_mapping_id IS NULL) OR(new_contribution_cents>0 AND result_contribution_id IS NOT NULL AND contribution_mapping_id IS NOT NULL)))) IS TRUE);
ALTER TABLE crest.owner_contribution_lots ALTER COLUMN source_funding_split_id DROP NOT NULL;
ALTER TABLE crest.owner_contribution_lots ADD COLUMN source_correction_id uuid;
ALTER TABLE crest.owner_contribution_lots ADD FOREIGN KEY(business_id,source_correction_id) REFERENCES crest.owner_funding_corrections(business_id,id);
ALTER TABLE crest.owner_contribution_lots ADD UNIQUE(business_id,source_correction_id);
ALTER TABLE crest.owner_contribution_lots ADD CHECK(num_nonnulls(source_funding_split_id,source_correction_id)=1);
CREATE TABLE crest.owner_funding_correction_consumptions(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),business_id uuid NOT NULL,source_correction_id uuid NOT NULL,obligation_id uuid NOT NULL,
 offset_cents bigint NOT NULL CHECK(offset_cents>=0),cents bigint NOT NULL CHECK(cents>0),recorded_at timestamptz NOT NULL DEFAULT clock_timestamp() CHECK(isfinite(recorded_at)),
 UNIQUE(business_id,id),CHECK(offset_cents::numeric+cents::numeric<=9223372036854775807),
 FOREIGN KEY(business_id,source_correction_id) REFERENCES crest.owner_funding_corrections(business_id,id),FOREIGN KEY(business_id,obligation_id) REFERENCES crest.owner_obligations(business_id,id));
CREATE INDEX owner_funding_correction_obligation_ranges ON crest.owner_funding_correction_consumptions(business_id,obligation_id,offset_cents);
ALTER TABLE crest.owner_funding_correction_consumptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE crest.owner_funding_correction_consumptions FORCE ROW LEVEL SECURITY;
CREATE TRIGGER owner_funding_correction_consumptions_retained BEFORE UPDATE OR DELETE OR TRUNCATE ON crest.owner_funding_correction_consumptions FOR EACH STATEMENT EXECUTE FUNCTION crest_private.reject_command_history_removal();
GRANT SELECT ON crest.owner_funding_correction_consumptions TO crest_finance_integrity_owner;
CREATE POLICY restoration_integrity_read ON crest.owner_funding_correction_consumptions FOR SELECT TO crest_finance_integrity_owner USING(true);
GRANT SELECT,INSERT ON crest.owner_funding_correction_consumptions TO crest_finance_account_owner;
CREATE POLICY restoration_owner_read ON crest.owner_funding_correction_consumptions FOR SELECT TO crest_finance_account_owner USING(business_id=nullif(current_setting('crest.business_id',true),'')::uuid);
ALTER TABLE crest.owner_contribution_movements ADD COLUMN restoration_of_id uuid;
ALTER TABLE crest.owner_contribution_movements ADD COLUMN source_correction_consumption_id uuid;
ALTER TABLE crest.owner_contribution_movements ADD FOREIGN KEY(business_id,restoration_of_id) REFERENCES crest.owner_contribution_movements(business_id,id);
ALTER TABLE crest.owner_contribution_movements ADD FOREIGN KEY(business_id,source_correction_consumption_id) REFERENCES crest.owner_funding_correction_consumptions(business_id,id);
DO $branch$ DECLARE item record;n integer:=0;BEGIN
 FOR item IN SELECT conname FROM pg_constraint WHERE conrelid='crest.owner_contribution_movements'::regclass AND contype='c' AND strpos(pg_get_expr(conbin,conrelid),'capital_return')>0 AND strpos(pg_get_expr(conbin,conrelid),'source_correction_id')>0 LOOP EXECUTE format('ALTER TABLE crest.owner_contribution_movements DROP CONSTRAINT %I',item.conname);n:=n+1;END LOOP;
 IF n<>1 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_RESTORATION_MOVEMENT_BASELINE_REQUIRED';END IF;
END $branch$;
ALTER TABLE crest.owner_contribution_movements ADD CHECK(((kind='capital_return' AND source_consumption_id IS NOT NULL AND source_correction_id IS NULL AND obligation_offset_cents IS NULL AND restoration_of_id IS NULL AND source_correction_consumption_id IS NULL)
 OR(kind='conversion' AND source_consumption_id IS NULL AND source_correction_id IS NOT NULL AND obligation_offset_cents IS NOT NULL AND restoration_of_id IS NULL AND source_correction_consumption_id IS NULL)
 OR(kind='conversion_restore' AND source_consumption_id IS NULL AND source_correction_id IS NOT NULL AND obligation_offset_cents IS NOT NULL AND restoration_of_id IS NOT NULL AND source_correction_consumption_id IS NOT NULL)) IS TRUE);
ALTER TABLE crest.owner_contribution_movements ADD CHECK(obligation_offset_cents IS NULL OR obligation_offset_cents::numeric+cents::numeric<=9223372036854775807);
DO $journal$ DECLARE definition text;ids text;BEGIN
 SELECT pg_get_expr(conbin,conrelid) INTO definition FROM pg_constraint WHERE conrelid='crest.journal_lines'::regclass AND conname='finance_journal_line_typed_source';
 IF definition IS NULL OR strpos(definition,'owner_correction_payable')=0 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_RESTORATION_JOURNAL_BASELINE_REQUIRED';END IF;
 SELECT string_agg(quote_ident(attname),',' ORDER BY attname) INTO ids FROM pg_attribute WHERE attrelid='crest.journal_lines'::regclass AND attnum>0 AND NOT attisdropped AND attname NOT IN('business_id','entry_id','account_id','fixed_mapping_id') AND attname LIKE '%_id';
 ALTER TABLE crest.journal_lines DROP CONSTRAINT finance_journal_line_typed_source;
 EXECUTE format('ALTER TABLE crest.journal_lines ADD CONSTRAINT finance_journal_line_typed_source CHECK(((%s) OR(fixed_mapping_id IS NOT NULL AND num_nonnulls(%s)=0 AND ((purpose=''owner_correction_capital'' AND credit_cents>0 AND debit_cents=0) OR(purpose=''owner_correction_payable'' AND debit_cents>0 AND credit_cents=0)))) IS TRUE)',definition,ids);
END $journal$;
DO $policies$ DECLARE relation text;BEGIN
 FOREACH relation IN ARRAY ARRAY['owner_funding_corrections','owner_funding_correction_consumptions','owner_contribution_lots','owner_contribution_movements','financial_events','atomic_finance_groups','journal_entries','journal_lines'] LOOP
 EXECUTE format('CREATE POLICY funding_restore_append ON crest.%I FOR INSERT TO crest_finance_account_owner WITH CHECK(business_id=nullif(current_setting(''crest.business_id'',true),'''')::uuid AND EXISTS(SELECT FROM crest_private.operations o WHERE o.business_id=%I.business_id AND o.operation_id=nullif(current_setting(''crest.operation_id'',true),'''')::uuid AND o.actor_id=nullif(current_setting(''crest.actor_id'',true),'''')::uuid AND o.command_type=''finance.owner.funding_restore'' AND o.state=''pending''))',relation,relation);
 END LOOP;
END $policies$;
CREATE POLICY funding_restore_operation_read ON crest_private.operations FOR SELECT TO crest_finance_account_owner USING(command_type='finance.owner.funding_restore' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
CREATE POLICY funding_restore_operation_claim ON crest_private.operations FOR INSERT TO crest_finance_account_owner WITH CHECK(command_type='finance.owner.funding_restore' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND created_by=actor_id AND state='pending' AND schema_version=1 AND origin='manual' AND import_row_id IS NULL);
CREATE POLICY funding_restore_operation_finish ON crest_private.operations FOR UPDATE TO crest_finance_account_owner USING(command_type='finance.owner.funding_restore' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND state='pending') WITH CHECK(command_type='finance.owner.funding_restore' AND state='committed' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
CREATE POLICY funding_restore_operation_integrity ON crest_private.operations FOR SELECT TO crest_finance_integrity_owner USING(command_type='finance.owner.funding_restore');
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
GRANT CREATE ON SCHEMA crest_private,crest_commands TO crest_finance_account_owner;
RESET ROLE;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.owner_contribution_original_mapping(business uuid,lot uuid) RETURNS uuid LANGUAGE sql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on AS $mapping$
 SELECT CASE WHEN l.source_funding_split_id IS NOT NULL THEN f.mapping_id ELSE c.contribution_mapping_id END
 FROM crest.owner_contribution_lots l LEFT JOIN crest.owner_funding_splits f ON(f.business_id,f.id)=(l.business_id,l.source_funding_split_id)
 LEFT JOIN crest.owner_funding_corrections c ON(c.business_id,c.id)=(l.business_id,l.source_correction_id)
 WHERE(l.business_id,l.id)=(business,lot) AND((f.personal_kind,f.event_id,f.owner_actor_id,f.account_id,f.personal_cents)=('contribution'::text,l.event_id,l.owner_actor_id,l.account_id,l.cents)
 OR(c.kind,c.result_contribution_id,c.owner_actor_id,c.contribution_account_id,c.new_contribution_cents)=('obligation_to_contribution'::text,l.id,l.owner_actor_id,l.account_id,l.cents) AND EXISTS(SELECT FROM crest.financial_events e WHERE(e.business_id,e.id,e.owner_funding_correction_id)=(l.business_id,l.event_id,c.id)));
$mapping$;
CREATE FUNCTION crest_private.owner_obligation_original_mapping(business uuid,obligation uuid) RETURNS uuid LANGUAGE sql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on AS $mapping$
 SELECT CASE WHEN o.source_funding_split_id IS NOT NULL THEN f.mapping_id ELSE c.payable_mapping_id END
 FROM crest.owner_obligations o LEFT JOIN crest.owner_funding_splits f ON(f.business_id,f.id)=(o.business_id,o.source_funding_split_id)
 LEFT JOIN crest.owner_funding_corrections c ON(c.business_id,c.id)=(o.business_id,o.source_correction_id)
 WHERE(o.business_id,o.id)=(business,obligation) AND((f.personal_kind,f.event_id,f.owner_actor_id,f.account_id,f.personal_cents)=('reimbursement_due'::text,o.event_id,o.owner_actor_id,o.account_id,o.cents)
 OR(c.kind,c.result_obligation_id,c.owner_actor_id,c.payable_account_id,c.cents)=('contribution_to_obligation'::text,o.id,o.owner_actor_id,o.account_id,o.cents) AND EXISTS(SELECT FROM crest.financial_events e WHERE(e.business_id,e.id,e.owner_funding_correction_id)=(o.business_id,o.event_id,c.id)));
$mapping$;
CREATE FUNCTION crest_private.owner_correction_selected_obligations(value jsonb) RETURNS TABLE(obligation_id uuid,offset_cents bigint,cents bigint)
LANGUAGE sql IMMUTABLE SET search_path=pg_catalog,pg_temp AS $slices$ SELECT(item->>'obligationId')::uuid,(item->>'offsetCents')::bigint,(item->>'cents')::bigint FROM jsonb_array_elements(value) item;$slices$;
CREATE FUNCTION crest_private.owner_restoration_segments(business uuid,correction uuid)
RETURNS TABLE(consumption_id uuid,obligation_id uuid,original_movement_id uuid,contribution_lot_id uuid,obligation_offset_cents bigint,offset_cents bigint,cents bigint)
LANGUAGE sql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on AS $segments$
 SELECT x.id,o.id,m.id,m.contribution_lot_id,greatest(x.offset_cents,m.obligation_offset_cents),m.offset_cents+(greatest(x.offset_cents,m.obligation_offset_cents)-m.obligation_offset_cents),
 least(x.offset_cents+x.cents,m.obligation_offset_cents+m.cents)-greatest(x.offset_cents,m.obligation_offset_cents)
 FROM crest.owner_funding_correction_consumptions x JOIN crest.owner_obligations o ON(o.business_id,o.id)=(x.business_id,x.obligation_id)
 JOIN crest.owner_funding_corrections c ON(c.business_id,c.id,c.result_obligation_id)=(o.business_id,o.source_correction_id,o.id)
 JOIN crest.owner_contribution_movements m ON(m.business_id,m.source_correction_id,m.kind)=(c.business_id,c.id,'conversion')
 WHERE(x.business_id,x.source_correction_id,c.kind)=(business,correction,'contribution_to_obligation') AND x.offset_cents<m.obligation_offset_cents+m.cents AND m.obligation_offset_cents<x.offset_cents+x.cents;
$segments$;
CREATE FUNCTION crest_private.owner_obligation_consumed_ranges(business uuid)
RETURNS TABLE(kind text,id uuid,obligation_id uuid,offset_cents bigint,cents bigint,event_id uuid,owner_id uuid,account_id uuid)
LANGUAGE sql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on AS $ranges$
 SELECT 'repayment',x.id,x.obligation_id,x.offset_cents,x.cents,e.id,s.owner_actor_id,s.account_id FROM crest.owner_obligation_consumptions x LEFT JOIN crest.owner_settlements s ON(s.business_id,s.id)=(x.business_id,x.settlement_id) LEFT JOIN crest.financial_events e ON(e.business_id,e.owner_settlement_id)=(s.business_id,s.id) WHERE x.business_id=business
 UNION ALL SELECT 'correction',x.id,x.obligation_id,x.offset_cents,x.cents,e.id,c.owner_actor_id,c.payable_account_id FROM crest.owner_funding_correction_consumptions x LEFT JOIN crest.owner_funding_corrections c ON(c.business_id,c.id)=(x.business_id,x.source_correction_id) LEFT JOIN crest.financial_events e ON(e.business_id,e.owner_funding_correction_id)=(c.business_id,c.id) WHERE x.business_id=business;
$ranges$;
CREATE FUNCTION crest_private.verify_owner_obligation_capacity(business uuid) RETURNS void LANGUAGE plpgsql SET search_path=pg_catalog,pg_temp SET row_security=on AS $verify$
BEGIN
 IF EXISTS(SELECT FROM crest_private.owner_obligation_consumed_ranges(business) x LEFT JOIN crest.owner_obligations o ON(o.business_id,o.id)=(business,x.obligation_id)
 LEFT JOIN crest.financial_events oe ON(oe.business_id,oe.id)=(o.business_id,o.event_id) LEFT JOIN crest.atomic_finance_groups og ON(og.business_id,og.id)=(oe.business_id,oe.group_id)
 LEFT JOIN crest.financial_events e ON(e.business_id,e.id)=(business,x.event_id) LEFT JOIN crest.atomic_finance_groups g ON(g.business_id,g.id)=(e.business_id,e.group_id)
 WHERE o.id IS NULL OR e.id IS NULL OR oe.id IS NULL OR g.id IS NULL OR og.id IS NULL OR(x.owner_id,x.account_id) IS DISTINCT FROM(o.owner_actor_id,o.account_id) OR x.offset_cents::numeric+x.cents::numeric>o.cents OR(oe.effective_on,og.commit_sequence,oe.event_sequence)>=(e.effective_on,g.commit_sequence,e.event_sequence))
 OR EXISTS(SELECT FROM crest_private.owner_obligation_consumed_ranges(business) a JOIN crest_private.owner_obligation_consumed_ranges(business) b ON b.obligation_id=a.obligation_id AND(b.kind,b.id)<>(a.kind,a.id) WHERE a.offset_cents::numeric<b.offset_cents::numeric+b.cents AND b.offset_cents::numeric<a.offset_cents::numeric+a.cents)
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_UNPAID_OBLIGATION_REQUIRED';END IF;
END $verify$;
-- Historical overlap is no longer sufficient once exact linked conversion
-- restoration exists. Preserve return-source checks; replace that one range
-- test with chronological available-range replay, not an exception/skip.
DO $capacity$ DECLARE definition text;needle text:=' OR EXISTS(SELECT FROM crest.owner_contribution_movements a JOIN crest.owner_contribution_movements b ON b.business_id=a.business_id AND b.contribution_lot_id=a.contribution_lot_id AND b.id<>a.id
 WHERE a.business_id=business AND a.offset_cents::numeric<b.offset_cents::numeric+b.cents AND b.offset_cents::numeric<a.offset_cents::numeric+a.cents)';BEGIN
 SELECT pg_get_functiondef(p.oid) INTO definition FROM pg_proc p WHERE p.oid='crest_private.verify_owner_contribution_movements(uuid)'::regprocedure AND p.proowner='crest_finance_integrity_owner'::regrole;
 IF definition IS NULL OR strpos(definition,needle)=0 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_RESTORATION_CAPACITY_BASELINE_REQUIRED';END IF;EXECUTE replace(definition,needle,'');
END $capacity$;
ALTER FUNCTION crest_private.verify_owner_contribution_movements(uuid) RENAME TO verify_owner_contribution_return_sources;
CREATE FUNCTION crest_private.verify_owner_contribution_movements(business uuid) RETURNS void LANGUAGE plpgsql SET search_path=pg_catalog,pg_temp SET row_security=on AS $capacity$
DECLARE origin record;movement record;available int8multirange;selected int8range;BEGIN
 PERFORM crest_private.verify_owner_contribution_return_sources(business);
 FOR origin IN SELECT * FROM crest.owner_contribution_lots WHERE business_id=business LOOP
  available:=int8multirange(int8range(0,origin.cents,'[)'));
  FOR movement IN SELECT m.*,e.effective_on,g.commit_sequence,e.event_sequence FROM crest.owner_contribution_movements m JOIN crest.financial_events e ON(e.business_id,e.id)=(m.business_id,m.event_id) JOIN crest.atomic_finance_groups g ON(g.business_id,g.id)=(e.business_id,e.group_id) WHERE(m.business_id,m.contribution_lot_id)=(business,origin.id) ORDER BY e.effective_on,g.commit_sequence,e.event_sequence,m.id LOOP
   selected:=int8range(movement.offset_cents,movement.offset_cents+movement.cents,'[)');
   IF movement.offset_cents+movement.cents>origin.cents OR(movement.owner_actor_id,movement.account_id) IS DISTINCT FROM(origin.owner_actor_id,origin.account_id) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_CONTRIBUTION_CAPACITY_REQUIRED';END IF;
   IF movement.kind IN('capital_return','conversion') THEN
    IF NOT available @> selected THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_CONTRIBUTION_CAPACITY_REQUIRED';END IF;available:=available-int8multirange(selected);
   ELSIF movement.kind='conversion_restore' THEN
    IF available && selected THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_CONTRIBUTION_CAPACITY_REQUIRED';END IF;available:=available+int8multirange(selected);
   ELSE RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_CONTRIBUTION_CAPACITY_REQUIRED';END IF;
  END LOOP;
 END LOOP;
 PERFORM crest_private.verify_owner_obligation_capacity(business);
END $capacity$;
-- Both an ordinary repayment and a correction now consume the same payable
-- ranges, under the finance lock already held by both posting commands.
ALTER FUNCTION crest_private.verify_owner_repayment(uuid,uuid) RENAME TO verify_owner_repayment_before_restoration;
CREATE FUNCTION crest_private.verify_owner_repayment(business uuid,event uuid) RETURNS void LANGUAGE plpgsql SET search_path=pg_catalog,pg_temp SET row_security=on AS $repay$
BEGIN PERFORM crest_private.verify_owner_repayment_before_restoration(business,event);PERFORM crest_private.verify_owner_obligation_capacity(business);END $repay$;
REVOKE ALL ON FUNCTION crest_private.owner_contribution_original_mapping(uuid,uuid),crest_private.owner_obligation_original_mapping(uuid,uuid),crest_private.owner_correction_selected_obligations(jsonb),crest_private.owner_restoration_segments(uuid,uuid),crest_private.owner_obligation_consumed_ranges(uuid),crest_private.verify_owner_obligation_capacity(uuid),crest_private.verify_owner_contribution_movements(uuid),crest_private.verify_owner_repayment(uuid,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.owner_contribution_original_mapping(uuid,uuid),crest_private.owner_obligation_original_mapping(uuid,uuid),crest_private.owner_correction_selected_obligations(jsonb),crest_private.owner_restoration_segments(uuid,uuid) TO crest_finance_account_owner;
-- Original contribution mappings now have two explicitly validated constructors:
-- a personally funded cost or a linked direct-obligation reclassification.
DO $forward$ DECLARE definition text;needle text:='LEFT JOIN crest.owner_funding_splits f ON(f.business_id,f.id)=(l.business_id,l.source_funding_split_id)';BEGIN
 SELECT pg_get_functiondef(p.oid) INTO definition FROM pg_proc p WHERE p.oid='crest_private.verify_owner_funding_correction(uuid,uuid)'::regprocedure AND p.proowner='crest_finance_integrity_owner'::regrole;
 IF definition IS NULL OR strpos(definition,needle)=0 OR strpos(definition,'(l.owner_actor_id,l.account_id,l.event_id,l.cents) IS DISTINCT FROM(c.owner_actor_id,c.contribution_account_id,f.event_id,f.personal_cents)')=0 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_RESTORATION_FORWARD_BASELINE_REQUIRED';END IF;
 definition:=replace(definition,needle,'LEFT JOIN LATERAL(SELECT crest_private.owner_contribution_original_mapping(business,l.id) AS mapping_id) f ON true');
 definition:=replace(definition,'(fm.business_id,fm.id)=(f.business_id,f.mapping_id)','(fm.business_id,fm.id)=(l.business_id,f.mapping_id)');
 definition:=replace(definition,'f.id IS NULL','f.mapping_id IS NULL');
 definition:=replace(definition,'(l.owner_actor_id,l.account_id,l.event_id,l.cents) IS DISTINCT FROM(c.owner_actor_id,c.contribution_account_id,f.event_id,f.personal_cents)','(l.owner_actor_id,l.account_id) IS DISTINCT FROM(c.owner_actor_id,c.contribution_account_id)');
 definition:=replace(definition,'(f.personal_kind,fm.purpose,fm.account_id) IS DISTINCT FROM(''contribution''::text,''owner_contribution''::text,l.account_id)','(fm.purpose,fm.account_id) IS DISTINCT FROM(''owner_contribution''::text,l.account_id)');
 definition:=replace(definition,'JOIN crest.owner_funding_splits f ON(f.business_id,f.id)=(l.business_id,l.source_funding_split_id)','JOIN LATERAL(SELECT crest_private.owner_contribution_original_mapping(business,l.id) AS mapping_id) f ON f.mapping_id IS NOT NULL');
 EXECUTE definition;
END $forward$;
ALTER FUNCTION crest_private.verify_owner_funding_correction(uuid,uuid) RENAME TO verify_owner_funding_conversion_only;
CREATE FUNCTION crest_private.owner_restoration_credit_sources(business uuid,correction uuid) RETURNS TABLE(mapping_id uuid,account_id uuid,cents bigint)
LANGUAGE sql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on AS $credits$
 SELECT crest_private.owner_contribution_original_mapping(business,l.id),l.account_id,s.cents FROM crest_private.owner_restoration_segments(business,correction) s JOIN crest.owner_contribution_lots l ON(l.business_id,l.id)=(business,s.contribution_lot_id)
 UNION ALL SELECT c.contribution_mapping_id,c.contribution_account_id,x.cents FROM crest.owner_funding_correction_consumptions x JOIN crest.owner_obligations o ON(o.business_id,o.id)=(x.business_id,x.obligation_id) JOIN crest.owner_funding_corrections c ON(c.business_id,c.id)=(x.business_id,x.source_correction_id) WHERE(x.business_id,x.source_correction_id)=(business,correction) AND o.source_funding_split_id IS NOT NULL;
$credits$;
CREATE FUNCTION crest_private.owner_funding_restoration_snapshot(c crest.owner_funding_corrections) RETURNS jsonb
LANGUAGE sql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on AS $snapshot$
 SELECT jsonb_build_object('schemaVersion',2,'kind',c.kind,'businessId',c.business_id,'operationId',c.operation_id,'correctionId',c.id,'ownerId',c.owner_actor_id,'eventId',e.id,'actualOn',to_char(c.actual_on,'YYYY-MM-DD'),'cents',c.cents::text,'contributionAccountId',c.contribution_account_id,'payableAccountId',c.payable_account_id,'contributionId',c.result_contribution_id,'contributionMappingId',c.contribution_mapping_id,'newContributionCents',c.new_contribution_cents::text,'selectedSlices',c.selected_slices,'evidence',c.evidence,'reason',c.reason,'confirmed',c.confirmed,'restoredSlices',coalesce((SELECT jsonb_agg(jsonb_build_object('movementId',m.id,'originalMovementId',m.restoration_of_id,'contributionLotId',m.contribution_lot_id,'offsetCents',m.offset_cents::text,'cents',m.cents::text,'obligationId',x.obligation_id,'obligationOffsetCents',m.obligation_offset_cents::text) ORDER BY m.restoration_of_id,m.offset_cents,m.id) FROM crest.owner_contribution_movements m JOIN crest.owner_funding_correction_consumptions x ON(x.business_id,x.id)=(m.business_id,m.source_correction_consumption_id) WHERE(m.business_id,m.source_correction_id,m.kind)=(c.business_id,c.id,'conversion_restore')),'[]'::jsonb))
 FROM crest.financial_events e WHERE(e.business_id,e.owner_funding_correction_id)=(c.business_id,c.id);
$snapshot$;
ALTER FUNCTION crest_private.owner_funding_correction_snapshot(crest.owner_funding_corrections) RENAME TO owner_funding_conversion_snapshot;
CREATE FUNCTION crest_private.owner_funding_correction_snapshot(c crest.owner_funding_corrections) RETURNS jsonb
LANGUAGE plpgsql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on AS $snapshot$
BEGIN IF c.kind='obligation_to_contribution' THEN RETURN crest_private.owner_funding_restoration_snapshot(c);END IF;RETURN crest_private.owner_funding_conversion_snapshot(c);END $snapshot$;
CREATE FUNCTION crest_private.verify_owner_funding_restoration(business uuid,event uuid) RETURNS void
LANGUAGE plpgsql SET search_path=pg_catalog,pg_temp SET row_security=on AS $verify$
DECLARE c crest.owner_funding_corrections;e crest.financial_events;g crest.atomic_finance_groups;direct bigint;journal uuid;receipt jsonb;BEGIN
 SELECT * INTO STRICT e FROM crest.financial_events WHERE business_id=$1 AND id=$2;SELECT * INTO STRICT c FROM crest.owner_funding_corrections WHERE business_id=$1 AND id=e.owner_funding_correction_id;SELECT * INTO STRICT g FROM crest.atomic_finance_groups WHERE business_id=$1 AND id=e.group_id;
 SELECT coalesce(sum(x.cents::numeric),0)::bigint INTO direct FROM crest.owner_funding_correction_consumptions x JOIN crest.owner_obligations o ON(o.business_id,o.id)=(x.business_id,x.obligation_id) WHERE(x.business_id,x.source_correction_id)=(business,c.id) AND o.source_funding_split_id IS NOT NULL;
 IF crest_private.owner_repayment_slices(c.selected_slices,'obligationId')<>c.cents OR(c.kind,e.template,e.template_version,e.event_sequence,e.effective_on) IS DISTINCT FROM('obligation_to_contribution'::text,'P21'::text,3,1,c.actual_on)
 OR(c.operation_id,c.created_by) IS DISTINCT FROM(g.operation_id,g.created_by) OR c.actual_on>(e.posted_at AT TIME ZONE e.time_zone)::date OR c.new_contribution_cents<>direct
 OR EXISTS(SELECT FROM crest.money_movements WHERE business_id=business AND event_id=e.id) OR EXISTS(SELECT FROM crest.owner_custody_movements WHERE business_id=business AND event_id=e.id)
 OR(SELECT count(*) FROM crest.owner_funding_correction_consumptions WHERE business_id=business AND source_correction_id=c.id)<>jsonb_array_length(c.selected_slices)
 OR EXISTS(SELECT FROM crest_private.owner_correction_selected_obligations(c.selected_slices) s LEFT JOIN crest.owner_obligations o ON(o.business_id,o.id)=(business,s.obligation_id)
 LEFT JOIN crest.account_mapping_versions m ON(m.business_id,m.id)=(business,crest_private.owner_obligation_original_mapping(business,o.id)) LEFT JOIN crest.accounts a ON(a.business_id,a.id)=(o.business_id,o.account_id)
 LEFT JOIN crest.financial_events oe ON(oe.business_id,oe.id)=(o.business_id,o.event_id) LEFT JOIN crest.atomic_finance_groups og ON(og.business_id,og.id)=(oe.business_id,oe.group_id)
 WHERE o.id IS NULL OR m.id IS NULL OR a.id IS NULL OR oe.id IS NULL OR og.id IS NULL OR(o.owner_actor_id,o.account_id) IS DISTINCT FROM(c.owner_actor_id,c.payable_account_id) OR(m.purpose,m.account_id) IS DISTINCT FROM('due_owner'::text,o.account_id) OR NOT crest_private.fixed_finance_mapping_matches('due_owner',a)
 OR s.offset_cents::numeric+s.cents::numeric>o.cents OR(oe.effective_on,og.commit_sequence,oe.event_sequence)>=(e.effective_on,g.commit_sequence,e.event_sequence)
 OR NOT EXISTS(SELECT FROM crest.owner_funding_correction_consumptions x WHERE(x.business_id,x.source_correction_id,x.obligation_id,x.offset_cents,x.cents)=(business,c.id,o.id,s.offset_cents,s.cents)))
 OR(SELECT count(*) FROM crest.owner_contribution_lots WHERE business_id=business AND source_correction_id=c.id)<>(CASE WHEN direct>0 THEN 1 ELSE 0 END)
 OR(direct>0 AND NOT EXISTS(SELECT FROM crest.owner_contribution_lots l JOIN crest.account_mapping_versions m ON(m.business_id,m.id,m.account_id)=(l.business_id,c.contribution_mapping_id,l.account_id) JOIN crest.accounts a ON(a.business_id,a.id)=(l.business_id,l.account_id) WHERE(l.business_id,l.id,l.event_id,l.owner_actor_id,l.account_id,l.cents,l.source_correction_id)=(business,c.result_contribution_id,e.id,c.owner_actor_id,c.contribution_account_id,direct,c.id) AND l.source_funding_split_id IS NULL AND m.purpose='owner_contribution' AND m.effective_from<=c.actual_on AND crest_private.fixed_finance_mapping_matches('owner_contribution',a)))
 OR EXISTS(SELECT FROM crest.owner_funding_correction_consumptions x JOIN crest.owner_obligations o ON(o.business_id,o.id)=(x.business_id,x.obligation_id) WHERE(x.business_id,x.source_correction_id)=(business,c.id) AND o.source_correction_id IS NOT NULL AND x.cents<>(SELECT coalesce(sum(s.cents::numeric),0) FROM crest_private.owner_restoration_segments(business,c.id) s WHERE s.consumption_id=x.id))
 OR(SELECT count(*) FROM crest.owner_contribution_movements WHERE business_id=business AND source_correction_id=c.id)<>(SELECT count(*) FROM crest_private.owner_restoration_segments(business,c.id))
 OR EXISTS(SELECT FROM crest_private.owner_restoration_segments(business,c.id) s JOIN crest.owner_contribution_lots l ON(l.business_id,l.id)=(business,s.contribution_lot_id)
 LEFT JOIN crest.account_mapping_versions fm ON(fm.business_id,fm.id)=(business,crest_private.owner_contribution_original_mapping(business,l.id)) LEFT JOIN crest.accounts a ON(a.business_id,a.id)=(l.business_id,l.account_id)
 JOIN crest.owner_contribution_movements original ON(original.business_id,original.id)=(business,s.original_movement_id) JOIN crest.financial_events oe ON(oe.business_id,oe.id)=(original.business_id,original.event_id) JOIN crest.atomic_finance_groups og ON(og.business_id,og.id)=(oe.business_id,oe.group_id)
 WHERE fm.id IS NULL OR a.id IS NULL OR(l.owner_actor_id,l.account_id,fm.purpose,fm.account_id) IS DISTINCT FROM(c.owner_actor_id,c.contribution_account_id,'owner_contribution'::text,l.account_id) OR NOT crest_private.fixed_finance_mapping_matches('owner_contribution',a)
 OR(oe.effective_on,og.commit_sequence,oe.event_sequence)>=(e.effective_on,g.commit_sequence,e.event_sequence)
 OR NOT EXISTS(SELECT FROM crest.owner_contribution_movements m WHERE(m.business_id,m.source_correction_id,m.kind,m.contribution_lot_id,m.event_id,m.owner_actor_id,m.account_id,m.offset_cents,m.cents,m.obligation_offset_cents,m.restoration_of_id,m.source_correction_consumption_id)=(business,c.id,'conversion_restore',l.id,e.id,c.owner_actor_id,c.contribution_account_id,s.offset_cents,s.cents,s.obligation_offset_cents,s.original_movement_id,s.consumption_id) AND m.source_consumption_id IS NULL))
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_FUNDING_RESTORATION_SOURCE_REQUIRED';END IF;
 PERFORM crest_private.verify_owner_contribution_movements(business);
 SELECT id INTO STRICT journal FROM crest.journal_entries WHERE business_id=business AND event_id=e.id;
 IF(SELECT count(*) FROM crest.journal_lines WHERE business_id=business AND entry_id=journal)<>(SELECT count(DISTINCT crest_private.owner_obligation_original_mapping(business,x.obligation_id)) FROM crest.owner_funding_correction_consumptions x WHERE x.business_id=business AND x.source_correction_id=c.id)+(SELECT count(DISTINCT mapping_id) FROM crest_private.owner_restoration_credit_sources(business,c.id))
 OR EXISTS(SELECT FROM(SELECT crest_private.owner_obligation_original_mapping(business,x.obligation_id) AS mapping_id,sum(x.cents::numeric) AS amount FROM crest.owner_funding_correction_consumptions x WHERE x.business_id=business AND x.source_correction_id=c.id GROUP BY 1) expected WHERE NOT EXISTS(SELECT FROM crest.journal_lines j WHERE(j.business_id,j.entry_id,j.account_id,j.fixed_mapping_id,j.purpose)=(business,journal,c.payable_account_id,expected.mapping_id,'owner_correction_payable') AND j.debit_cents=expected.amount AND j.credit_cents=0))
 OR EXISTS(SELECT FROM(SELECT mapping_id,sum(cents::numeric) AS amount FROM crest_private.owner_restoration_credit_sources(business,c.id) GROUP BY mapping_id) expected WHERE NOT EXISTS(SELECT FROM crest.journal_lines j WHERE(j.business_id,j.entry_id,j.account_id,j.fixed_mapping_id,j.purpose)=(business,journal,c.contribution_account_id,expected.mapping_id,'owner_correction_capital') AND j.credit_cents=expected.amount AND j.debit_cents=0))
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_FUNDING_RESTORATION_JOURNAL_REQUIRED';END IF;
 receipt:=crest_private.owner_funding_correction_snapshot(c);
 IF NOT EXISTS(SELECT FROM crest_private.operations op JOIN crest_private.audit_events a ON(a.business_id,a.operation_id,a.actor_id)=(op.business_id,op.operation_id,op.actor_id) JOIN crest.accounting_periods p ON(p.business_id,p.id)=(e.business_id,e.period_id)
 WHERE(op.business_id,op.operation_id,op.actor_id,op.command_type,op.state,op.recovery_epoch)=(business,c.operation_id,c.created_by,'finance.owner.funding_restore','committed',g.recovery_epoch)
 AND op.result=receipt AND op.payload_hash=encode(sha256(convert_to(jsonb_build_array('finance.owner.funding_restore',1,business,c.created_by,g.recovery_epoch,c.id,c.result_contribution_id,c.contribution_mapping_id,c.actual_on,c.selected_slices,c.evidence,c.reason,true)::text,'UTF8')),'hex')
 AND(a.entity_kind,a.entity_id,a.entity_version,a.action,a.reason)=('owner_funding_corrections',c.id,1,'record',c.reason) AND a.delta=jsonb_build_object('schemaVersion',1,'before',NULL,'after',receipt)
 AND p.time_zone=e.time_zone AND e.effective_on BETWEEN p.starts_on AND p.through_on AND e.period_generation=coalesce((SELECT max(generation) FROM crest.accounting_period_locks WHERE business_id=business AND period_id=p.id),0))
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_FUNDING_RESTORATION_AUDIT_REQUIRED';END IF;
END $verify$;
CREATE FUNCTION crest_private.verify_owner_funding_correction(business uuid,event uuid) RETURNS void LANGUAGE plpgsql SET search_path=pg_catalog,pg_temp SET row_security=on AS $dispatch$
BEGIN IF EXISTS(SELECT FROM crest.financial_events e JOIN crest.owner_funding_corrections c ON(c.business_id,c.id)=(e.business_id,e.owner_funding_correction_id) WHERE(e.business_id,e.id,c.kind)=(business,event,'obligation_to_contribution')) THEN PERFORM crest_private.verify_owner_funding_restoration(business,event);ELSE PERFORM crest_private.verify_owner_funding_conversion_only(business,event);END IF;END $dispatch$;
CREATE OR REPLACE FUNCTION crest_private.verify_owner_funding_row() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $row$
DECLARE correction uuid:=nullif(to_jsonb(NEW)->>'source_correction_id','')::uuid;BEGIN
 IF correction IS NULL THEN PERFORM crest_private.verify_mixed_owner_expense(NEW.business_id,NEW.event_id);RETURN NULL;END IF;
 IF NOT EXISTS(SELECT FROM crest.owner_funding_corrections c JOIN crest.financial_events e ON(e.business_id,e.owner_funding_correction_id)=(c.business_id,c.id) WHERE(c.business_id,c.id,e.id,c.owner_actor_id)=(NEW.business_id,correction,NEW.event_id,NEW.owner_actor_id)
 AND((TG_TABLE_NAME='owner_contribution_lots' AND(c.kind,c.result_contribution_id,c.contribution_account_id,c.new_contribution_cents)=('obligation_to_contribution'::text,NEW.id,NEW.account_id,NEW.cents))
 OR(TG_TABLE_NAME='owner_obligations' AND(c.kind,c.result_obligation_id,c.payable_account_id,c.cents)=('contribution_to_obligation'::text,NEW.id,NEW.account_id,NEW.cents))))
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_FUNDING_CORRECTION_ORIGIN_REQUIRED';END IF;
 PERFORM crest_private.verify_owner_funding_correction(NEW.business_id,NEW.event_id);RETURN NULL;
END $row$;
REVOKE ALL ON FUNCTION crest_private.owner_restoration_credit_sources(uuid,uuid),crest_private.owner_funding_restoration_snapshot(crest.owner_funding_corrections),crest_private.owner_funding_correction_snapshot(crest.owner_funding_corrections),crest_private.verify_owner_funding_restoration(uuid,uuid),crest_private.verify_owner_funding_correction(uuid,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.owner_restoration_credit_sources(uuid,uuid),crest_private.owner_funding_restoration_snapshot(crest.owner_funding_corrections),crest_private.owner_funding_correction_snapshot(crest.owner_funding_corrections) TO crest_finance_account_owner;
CREATE FUNCTION crest_private.check_owner_restoration_consumption_row() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $row$
DECLARE event uuid;BEGIN
 SELECT e.id INTO event FROM crest.owner_funding_corrections c JOIN crest.financial_events e ON(e.business_id,e.owner_funding_correction_id)=(c.business_id,c.id) WHERE(c.business_id,c.id,c.kind)=(NEW.business_id,NEW.source_correction_id,'obligation_to_contribution');
 IF event IS NULL THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_FUNDING_RESTORATION_SOURCE_REQUIRED';END IF;
 PERFORM crest_private.verify_owner_funding_restoration(NEW.business_id,event);RETURN NULL;
END $row$;
REVOKE ALL ON FUNCTION crest_private.check_owner_restoration_consumption_row() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.check_owner_restoration_consumption_row() TO crest_schema_owner;
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
CREATE CONSTRAINT TRIGGER owner_restoration_consumption_complete AFTER INSERT ON crest.owner_funding_correction_consumptions DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION crest_private.check_owner_restoration_consumption_row();
RESET ROLE;
SET LOCAL ROLE crest_finance_account_owner;
-- Preserve forward receipt/API behavior, while deriving debits from either
-- supported immutable contribution constructor rather than assuming a cost row.
DO $forward$ DECLARE definition text;needle text:='JOIN crest.owner_funding_splits f ON(f.business_id,f.id)=(l.business_id,l.source_funding_split_id)';BEGIN
 SELECT pg_get_functiondef(p.oid) INTO definition FROM pg_proc p WHERE p.oid='crest_commands.correct_fictional_contribution_to_owner_payable(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,uuid,date,jsonb,jsonb,text,boolean)'::regprocedure AND p.proowner='crest_finance_account_owner'::regrole;
 IF definition IS NULL OR strpos(definition,needle)=0 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_RESTORATION_COMMAND_BASELINE_REQUIRED';END IF;
 EXECUTE replace(definition,needle,'JOIN LATERAL(SELECT crest_private.owner_contribution_original_mapping(requested_business,l.id) AS mapping_id) f ON f.mapping_id IS NOT NULL');
END $forward$;
CREATE FUNCTION crest_commands.correct_fictional_owner_payable_to_contribution(
 credential_hash bytea,expected_session uuid,expected_actor uuid,expected_issuer text,expected_subject uuid,expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,
 expected_epoch uuid,requested_operation uuid,requested_correction uuid,requested_contribution uuid,requested_contribution_mapping uuid,
 correction_on date,selected_slices jsonb,correction_evidence jsonb,correction_reason text,confirmed boolean
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $post$
DECLARE auth jsonb;digest text;claimed uuid;saved record;gross bigint;direct bigint;owner_id uuid;capital_account uuid;payable_account uuid;capital_mapping crest.account_mapping_versions;period record;c crest.owner_funding_corrections;group_id uuid;event_id uuid;journal uuid;receipt jsonb;BEGIN
 IF requested_operation IS NULL OR requested_correction IS NULL OR correction_on IS NULL OR correction_on<DATE '1900-01-01' OR correction_on>DATE '9999-12-31' OR confirmed IS DISTINCT FROM true
 OR correction_reason IS NULL OR char_length(correction_reason) NOT BETWEEN 1 AND 1000 OR correction_reason<>btrim(correction_reason) OR correction_reason~'[[:cntrl:]]'
 OR jsonb_typeof(correction_evidence) IS DISTINCT FROM 'object' OR NOT correction_evidence?&ARRAY['reference','sha256'] OR correction_evidence-ARRAY['reference','sha256']<>'{}'::jsonb
 OR jsonb_typeof(correction_evidence->'reference') IS DISTINCT FROM 'string' OR char_length(correction_evidence->>'reference') NOT BETWEEN 1 AND 1000 OR correction_evidence->>'reference'<>btrim(correction_evidence->>'reference') OR correction_evidence->>'reference'~'[[:cntrl:]]'
 OR jsonb_typeof(correction_evidence->'sha256') IS DISTINCT FROM 'string' OR correction_evidence->>'sha256'!~'^[0-9a-f]{64}$'
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_FUNDING_RESTORATION_REVIEW_REQUIRED';END IF;
 gross:=crest_private.owner_repayment_slices(selected_slices,'obligationId');
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);auth:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 PERFORM set_config('crest.business_id',requested_business::text,true),set_config('crest.actor_id',expected_actor::text,true),set_config('crest.operation_id',requested_operation::text,true);
 digest:=encode(sha256(convert_to(jsonb_build_array('finance.owner.funding_restore',1,requested_business,expected_actor,expected_epoch,requested_correction,requested_contribution,requested_contribution_mapping,correction_on,selected_slices,correction_evidence,correction_reason,true)::text,'UTF8')),'hex');
 INSERT INTO crest_private.operations(business_id,operation_id,actor_id,command_type,schema_version,recovery_epoch,payload_hash,created_by,origin) VALUES(requested_business,requested_operation,expected_actor,'finance.owner.funding_restore',1,expected_epoch,digest,expected_actor,'manual') ON CONFLICT(business_id,operation_id) DO NOTHING RETURNING id INTO claimed;
 IF claimed IS NULL THEN SELECT op.* INTO saved FROM crest_private.operations op WHERE op.business_id=requested_business AND op.operation_id=requested_operation AND op.actor_id=expected_actor AND op.command_type='finance.owner.funding_restore' AND op.state='committed';IF NOT FOUND OR(saved.payload_hash,saved.recovery_epoch) IS DISTINCT FROM(digest,expected_epoch) THEN RETURN jsonb_build_object('state','conflict','reason','operation');END IF;PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);RETURN jsonb_build_object('state','committed','receipt',saved.result);END IF;
 PERFORM id FROM crest_private.finance_controls WHERE business_id=requested_business FOR UPDATE;IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='FINANCE_ACCOUNT_SETUP_REQUIRED';END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 IF correction_on>(clock_timestamp() AT TIME ZONE(auth->>'timezone'))::date THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_FUNDING_RESTORATION_DATE_REQUIRED';END IF;
 SELECT o.owner_actor_id,o.account_id INTO owner_id,payable_account FROM crest_private.owner_correction_selected_obligations(selected_slices) s JOIN crest.owner_obligations o ON(o.business_id,o.id)=(requested_business,s.obligation_id) ORDER BY o.id,s.offset_cents LIMIT 1;
 IF owner_id IS NULL OR payable_account IS NULL THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_FUNDING_RESTORATION_SOURCE_REQUIRED';END IF;
 SELECT coalesce(sum(s.cents::numeric) FILTER(WHERE o.source_funding_split_id IS NOT NULL),0)::bigint INTO direct FROM crest_private.owner_correction_selected_obligations(selected_slices) s JOIN crest.owner_obligations o ON(o.business_id,o.id)=(requested_business,s.obligation_id);
 IF direct>0 THEN
  IF requested_contribution IS NULL OR requested_contribution_mapping IS NULL THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_FUNDING_RESTORATION_REVIEW_REQUIRED';END IF;
  SELECT * INTO STRICT capital_mapping FROM crest.account_mapping_versions WHERE business_id=requested_business AND id=crest_private.owner_funding_mapping(requested_business,'owner_contribution',correction_on);
  IF capital_mapping.id<>requested_contribution_mapping THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_FUNDING_RESTORATION_MAPPING_REQUIRED';END IF;capital_account:=capital_mapping.account_id;
 ELSE
  IF requested_contribution IS NOT NULL OR requested_contribution_mapping IS NOT NULL THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_FUNDING_RESTORATION_REVIEW_REQUIRED';END IF;
  SELECT l.account_id INTO capital_account FROM crest_private.owner_correction_selected_obligations(selected_slices) s JOIN crest.owner_obligations o ON(o.business_id,o.id)=(requested_business,s.obligation_id) JOIN crest.owner_contribution_movements m ON(m.business_id,m.source_correction_id,m.kind)=(o.business_id,o.source_correction_id,'conversion') JOIN crest.owner_contribution_lots l ON(l.business_id,l.id)=(m.business_id,m.contribution_lot_id)
  WHERE s.offset_cents<m.obligation_offset_cents+m.cents AND m.obligation_offset_cents<s.offset_cents+s.cents ORDER BY m.id LIMIT 1;
  IF capital_account IS NULL THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_FUNDING_RESTORATION_SOURCE_REQUIRED';END IF;
 END IF;
 SELECT * INTO STRICT period FROM crest_private.require_open_accounting_period(requested_business,correction_on,auth->>'timezone');
 INSERT INTO crest.owner_funding_corrections(id,business_id,owner_actor_id,kind,actual_on,contribution_account_id,payable_account_id,cents,result_contribution_id,contribution_mapping_id,new_contribution_cents,selected_slices,evidence,reason,confirmed,operation_id,created_by)
 VALUES(requested_correction,requested_business,owner_id,'obligation_to_contribution',correction_on,capital_account,payable_account,gross,requested_contribution,requested_contribution_mapping,direct,selected_slices,correction_evidence,correction_reason,true,requested_operation,expected_actor) RETURNING * INTO c;
 INSERT INTO crest.atomic_finance_groups(business_id,commit_sequence,recovery_epoch,created_by,operation_id) SELECT requested_business,coalesce(max(commit_sequence),0)+1,expected_epoch,expected_actor,requested_operation FROM crest.atomic_finance_groups WHERE business_id=requested_business RETURNING id INTO group_id;
 INSERT INTO crest.financial_events(business_id,group_id,event_sequence,owner_funding_correction_id,period_id,period_generation,effective_on,time_zone,template,template_version) VALUES(requested_business,group_id,1,c.id,period.period_id,period.generation,correction_on,auth->>'timezone','P21',3) RETURNING id INTO event_id;
 INSERT INTO crest.owner_funding_correction_consumptions(business_id,source_correction_id,obligation_id,offset_cents,cents) SELECT requested_business,c.id,s.obligation_id,s.offset_cents,s.cents FROM crest_private.owner_correction_selected_obligations(selected_slices) s;
 IF(SELECT count(*) FROM crest_private.owner_restoration_segments(requested_business,c.id))>256 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='OWNER_FUNDING_RESTORATION_SIZE_REQUIRED';END IF;
 IF direct>0 THEN INSERT INTO crest.owner_contribution_lots(id,business_id,event_id,owner_actor_id,account_id,cents,source_correction_id) VALUES(requested_contribution,requested_business,event_id,owner_id,capital_account,direct,c.id);END IF;
 INSERT INTO crest.owner_contribution_movements(business_id,contribution_lot_id,event_id,owner_actor_id,account_id,kind,offset_cents,cents,source_correction_id,obligation_offset_cents,restoration_of_id,source_correction_consumption_id)
 SELECT requested_business,s.contribution_lot_id,event_id,owner_id,capital_account,'conversion_restore',s.offset_cents,s.cents,c.id,s.obligation_offset_cents,s.original_movement_id,s.consumption_id FROM crest_private.owner_restoration_segments(requested_business,c.id) s;
 INSERT INTO crest.journal_entries(business_id,event_id,entry_sequence) VALUES(requested_business,event_id,1) RETURNING id INTO journal;
 INSERT INTO crest.journal_lines(business_id,entry_id,account_id,fixed_mapping_id,purpose,debit_cents,credit_cents)
 SELECT requested_business,journal,payable_account,crest_private.owner_obligation_original_mapping(requested_business,x.obligation_id),'owner_correction_payable',sum(x.cents::numeric)::bigint,0 FROM crest.owner_funding_correction_consumptions x WHERE(x.business_id,x.source_correction_id)=(requested_business,c.id) GROUP BY 4;
 INSERT INTO crest.journal_lines(business_id,entry_id,account_id,fixed_mapping_id,purpose,debit_cents,credit_cents)
 SELECT requested_business,journal,capital_account,s.mapping_id,'owner_correction_capital',0,sum(s.cents::numeric)::bigint FROM crest_private.owner_restoration_credit_sources(requested_business,c.id) s GROUP BY s.mapping_id;
 receipt:=crest_private.owner_funding_correction_snapshot(c);
 IF octet_length(receipt::text)>65536 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='OWNER_FUNDING_RESTORATION_SIZE_REQUIRED';END IF;
 INSERT INTO crest_private.audit_events(business_id,operation_id,actor_id,created_by,entity_kind,entity_id,entity_version,action,reason,delta,origin) VALUES(requested_business,requested_operation,expected_actor,expected_actor,'owner_funding_corrections',c.id,1,'record',correction_reason,jsonb_build_object('schemaVersion',1,'before',NULL,'after',receipt),'manual');
 UPDATE crest_private.operations SET state='committed',result_schema_version=2,result=receipt WHERE business_id=requested_business AND operation_id=requested_operation;
 RETURN jsonb_build_object('state','committed','receipt',receipt);
END $post$;
CREATE FUNCTION crest_commands.lookup_fictional_owner_funding_restoration(
 credential_hash bytea,expected_session uuid,expected_actor uuid,expected_issuer text,expected_subject uuid,expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,original_epoch uuid,original_operation uuid,original_correction uuid
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $lookup$
DECLARE saved record;c crest.owner_funding_corrections;receipt jsonb;BEGIN
 IF original_epoch IS NULL OR original_operation IS NULL OR original_correction IS NULL THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_FUNDING_RESTORATION_REVIEW_REQUIRED';END IF;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);PERFORM set_config('crest.business_id',requested_business::text,true),set_config('crest.actor_id',expected_actor::text,true),set_config('crest.operation_id',original_operation::text,true);
 SELECT * INTO saved FROM crest_private.operations op WHERE op.business_id=requested_business AND op.operation_id=original_operation AND op.actor_id=expected_actor AND op.command_type='finance.owner.funding_restore' AND op.state='committed';
 IF NOT FOUND THEN RETURN jsonb_build_object('state','absent');END IF;
 SELECT * INTO c FROM crest.owner_funding_corrections WHERE business_id=requested_business AND id=original_correction AND operation_id=original_operation AND kind='obligation_to_contribution';
 IF c.id IS NULL OR saved.recovery_epoch<>original_epoch THEN RETURN jsonb_build_object('state','conflict','reason','operation');END IF;
 receipt:=crest_private.owner_funding_correction_snapshot(c);IF saved.result IS DISTINCT FROM receipt THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_FUNDING_RESTORATION_ORIGINAL_REQUIRED';END IF;RETURN jsonb_build_object('state','committed','receipt',receipt);
END $lookup$;
REVOKE ALL ON FUNCTION crest_commands.correct_fictional_owner_payable_to_contribution(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,uuid,date,jsonb,jsonb,text,boolean),crest_commands.lookup_fictional_owner_funding_restoration(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid) FROM PUBLIC;
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
REVOKE CREATE ON SCHEMA crest_private,crest_commands FROM crest_finance_account_owner;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
RESET ROLE;
