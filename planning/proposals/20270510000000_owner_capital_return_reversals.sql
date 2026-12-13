-- HELD ACCOUNTING26.3/26.3a: evidenced erroneous-no-movement correction.
-- P21v4 is an exact partial/full contra to P21v2, not a new receipt/return.
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
CREATE TABLE crest.owner_capital_return_reversals(
 id uuid PRIMARY KEY,business_id uuid NOT NULL,original_settlement_id uuid NOT NULL,
 actual_on date NOT NULL CHECK(isfinite(actual_on)),cents bigint NOT NULL CHECK(cents>0),
 correction_kind text NOT NULL CHECK(correction_kind='erroneous_no_movement'),
 custody_slices jsonb NOT NULL,contribution_slices jsonb NOT NULL,
 evidence jsonb NOT NULL CHECK((jsonb_typeof(evidence)='object' AND evidence?&ARRAY['reference','sha256'] AND evidence-ARRAY['reference','sha256']='{}'::jsonb AND jsonb_typeof(evidence->'reference')='string' AND char_length(evidence->>'reference') BETWEEN 1 AND 1000 AND evidence->>'reference'=btrim(evidence->>'reference') AND evidence->>'reference'!~'[[:cntrl:]]' AND jsonb_typeof(evidence->'sha256')='string' AND evidence->>'sha256'~'^[0-9a-f]{64}$') IS TRUE),
 reason text NOT NULL CHECK(char_length(reason) BETWEEN 1 AND 1000 AND reason=btrim(reason) AND reason!~'[[:cntrl:]]'),
 confirmed boolean NOT NULL CHECK(confirmed),original_external_evidence_id uuid,
 operation_id uuid NOT NULL,created_by uuid NOT NULL,created_at timestamptz NOT NULL DEFAULT clock_timestamp() CHECK(isfinite(created_at)),
 UNIQUE(business_id,id),UNIQUE(business_id,operation_id),
 FOREIGN KEY(business_id,original_settlement_id) REFERENCES crest.owner_settlements(business_id,id),
 FOREIGN KEY(business_id,original_external_evidence_id) REFERENCES crest.external_money_evidence(business_id,id),
 FOREIGN KEY(business_id,created_by) REFERENCES crest.memberships(business_id,actor_id),
 FOREIGN KEY(business_id,operation_id,created_by) REFERENCES crest_private.operations(business_id,operation_id,actor_id));
ALTER TABLE crest.owner_capital_return_reversals ENABLE ROW LEVEL SECURITY;
ALTER TABLE crest.owner_capital_return_reversals FORCE ROW LEVEL SECURITY;
CREATE TRIGGER capital_return_reversals_retained BEFORE UPDATE OR DELETE OR TRUNCATE ON crest.owner_capital_return_reversals FOR EACH STATEMENT EXECUTE FUNCTION crest_private.reject_command_history_removal();
GRANT SELECT ON crest.owner_capital_return_reversals TO crest_finance_integrity_owner;
CREATE POLICY return_reversal_integrity_read ON crest.owner_capital_return_reversals FOR SELECT TO crest_finance_integrity_owner USING(true);
GRANT SELECT,INSERT ON crest.owner_capital_return_reversals TO crest_finance_account_owner;
CREATE POLICY return_reversal_owner_read ON crest.owner_capital_return_reversals FOR SELECT TO crest_finance_account_owner USING(business_id=nullif(current_setting('crest.business_id',true),'')::uuid);
ALTER TABLE crest.financial_events ADD COLUMN owner_capital_return_reversal_id uuid;
ALTER TABLE crest.financial_events ADD FOREIGN KEY(business_id,owner_capital_return_reversal_id) REFERENCES crest.owner_capital_return_reversals(business_id,id);
ALTER TABLE crest.financial_events ADD UNIQUE(business_id,owner_capital_return_reversal_id);
ALTER TABLE crest.owner_custody_range_movements ALTER COLUMN source_consumption_id DROP NOT NULL;
ALTER TABLE crest.owner_custody_range_movements DROP CONSTRAINT owner_custody_range_movements_kind_check;
ALTER TABLE crest.owner_custody_range_movements ADD COLUMN restoration_of_id uuid;
ALTER TABLE crest.owner_custody_range_movements ADD COLUMN source_return_reversal_id uuid;
ALTER TABLE crest.owner_custody_range_movements ADD FOREIGN KEY(business_id,restoration_of_id) REFERENCES crest.owner_custody_range_movements(business_id,id);
ALTER TABLE crest.owner_custody_range_movements ADD FOREIGN KEY(business_id,source_return_reversal_id) REFERENCES crest.owner_capital_return_reversals(business_id,id);
ALTER TABLE crest.owner_custody_range_movements ADD CHECK(((kind='consume' AND source_consumption_id IS NOT NULL AND restoration_of_id IS NULL AND source_return_reversal_id IS NULL) OR(kind='restore' AND source_consumption_id IS NULL AND restoration_of_id IS NOT NULL AND source_return_reversal_id IS NOT NULL)) IS TRUE);
ALTER TABLE crest.owner_contribution_movements ADD COLUMN source_return_reversal_id uuid;
ALTER TABLE crest.owner_contribution_movements ADD FOREIGN KEY(business_id,source_return_reversal_id) REFERENCES crest.owner_capital_return_reversals(business_id,id);
DO $shape$ DECLARE item record;n integer:=0;BEGIN
 FOR item IN SELECT conname,pg_get_expr(conbin,conrelid) AS expression FROM pg_constraint WHERE conrelid='crest.owner_contribution_movements'::regclass AND contype='c' AND strpos(pg_get_expr(conbin,conrelid),'conversion_restore')>0 LOOP
  EXECUTE format('ALTER TABLE crest.owner_contribution_movements DROP CONSTRAINT %I',item.conname);
  EXECUTE format('ALTER TABLE crest.owner_contribution_movements ADD CONSTRAINT %I CHECK((((%s) AND source_return_reversal_id IS NULL) OR(kind=''capital_return_restore'' AND source_consumption_id IS NULL AND source_correction_id IS NULL AND obligation_offset_cents IS NULL AND restoration_of_id IS NOT NULL AND source_correction_consumption_id IS NULL AND source_return_reversal_id IS NOT NULL)) IS TRUE)',item.conname,item.expression);n:=n+1;
 END LOOP;
 IF n<>1 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='RETURN_REVERSAL_MOVEMENT_BASELINE_REQUIRED';END IF;
 -- Every old custody shape remains; the new source is an internal exact contra.
 FOR item IN SELECT conname,pg_get_expr(conbin,conrelid) AS expression FROM pg_constraint WHERE conrelid='crest.owner_custody_movements'::regclass AND contype='c' AND strpos(pg_get_expr(conbin,conrelid),'cause')>0 LOOP
  EXECUTE format('ALTER TABLE crest.owner_custody_movements DROP CONSTRAINT %I',item.conname);
  EXECUTE format('ALTER TABLE crest.owner_custody_movements ADD CONSTRAINT %I CHECK(((%s) OR(cause=''capital_return_reversal'' AND direction=''increase'' AND flow=''noncash_designation'' AND opening_component_id IS NULL AND evidence_id IS NULL)) IS TRUE)',item.conname,item.expression);
 END LOOP;
END $shape$;
DO $typed$ DECLARE expression text;ids text;BEGIN
 SELECT pg_get_expr(conbin,conrelid) INTO expression FROM pg_constraint WHERE conrelid='crest.financial_events'::regclass AND conname='finance_event_typed_source';
 IF expression IS NULL OR strpos(expression,'owner_funding_correction_id')=0 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='RETURN_REVERSAL_EVENT_BASELINE_REQUIRED';END IF;
 SELECT string_agg(quote_ident(attname),',' ORDER BY attname) INTO ids FROM pg_attribute WHERE attrelid='crest.financial_events'::regclass AND attnum>0 AND NOT attisdropped AND attname NOT IN('business_id','group_id','period_id','owner_capital_return_reversal_id') AND attname LIKE '%_id';
 ALTER TABLE crest.financial_events DROP CONSTRAINT finance_event_typed_source;
 EXECUTE format('ALTER TABLE crest.financial_events ADD CONSTRAINT finance_event_typed_source CHECK((((%s) AND owner_capital_return_reversal_id IS NULL) OR(owner_capital_return_reversal_id IS NOT NULL AND template=''P21'' AND template_version=4 AND zero_effect_reason IS NULL AND num_nonnulls(%s)=0)) IS TRUE)',expression,ids);
 SELECT pg_get_expr(conbin,conrelid) INTO expression FROM pg_constraint WHERE conrelid='crest.financial_events'::regclass AND conname='financial_events_template_version_check';
 IF expression IS NULL THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='RETURN_REVERSAL_VERSION_BASELINE_REQUIRED';END IF;
 ALTER TABLE crest.financial_events DROP CONSTRAINT financial_events_template_version_check;
 EXECUTE format('ALTER TABLE crest.financial_events ADD CONSTRAINT financial_events_template_version_check CHECK(((%s) OR(template=''P21'' AND template_version=4 AND owner_capital_return_reversal_id IS NOT NULL)) IS TRUE)',expression);
 SELECT pg_get_expr(conbin,conrelid) INTO expression FROM pg_constraint WHERE conrelid='crest.journal_lines'::regclass AND conname='finance_journal_line_typed_source';
 IF expression IS NULL OR strpos(expression,'owner_capital_return')=0 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='RETURN_REVERSAL_JOURNAL_BASELINE_REQUIRED';END IF;
 SELECT string_agg(quote_ident(attname),',' ORDER BY attname) INTO ids FROM pg_attribute WHERE attrelid='crest.journal_lines'::regclass AND attnum>0 AND NOT attisdropped AND attname NOT IN('business_id','entry_id','account_id','fixed_mapping_id','custody_movement_id') AND attname LIKE '%_id';
 ALTER TABLE crest.journal_lines DROP CONSTRAINT finance_journal_line_typed_source;
 EXECUTE format('ALTER TABLE crest.journal_lines ADD CONSTRAINT finance_journal_line_typed_source CHECK(((%s) OR(num_nonnulls(%s)=0 AND ((purpose=''owner_capital_return_restore'' AND fixed_mapping_id IS NOT NULL AND custody_movement_id IS NULL AND debit_cents=0 AND credit_cents>0) OR(purpose=''owner_capital_return_restore_custody'' AND fixed_mapping_id IS NULL AND custody_movement_id IS NOT NULL AND debit_cents>0 AND credit_cents=0)))) IS TRUE)',expression,ids);
END $typed$;
GRANT SELECT,INSERT ON crest.owner_custody_range_movements TO crest_finance_account_owner;
CREATE POLICY return_reversal_range_read ON crest.owner_custody_range_movements FOR SELECT TO crest_finance_account_owner USING(business_id=nullif(current_setting('crest.business_id',true),'')::uuid);
DO $policies$ DECLARE relation text;BEGIN
 FOREACH relation IN ARRAY ARRAY['owner_capital_return_reversals','owner_custody_range_movements','owner_contribution_movements','owner_custody_movements','financial_events','atomic_finance_groups','journal_entries','journal_lines'] LOOP
 EXECUTE format('CREATE POLICY return_reversal_append ON crest.%I FOR INSERT TO crest_finance_account_owner WITH CHECK(business_id=nullif(current_setting(''crest.business_id'',true),'''')::uuid AND EXISTS(SELECT FROM crest_private.operations o WHERE o.business_id=%I.business_id AND o.operation_id=nullif(current_setting(''crest.operation_id'',true),'''')::uuid AND o.actor_id=nullif(current_setting(''crest.actor_id'',true),'''')::uuid AND o.command_type=''finance.owner.capital_return_reversal'' AND o.state=''pending''))',relation,relation);
 END LOOP;
END $policies$;
CREATE POLICY return_reversal_operation_read ON crest_private.operations FOR SELECT TO crest_finance_account_owner USING(command_type IN('finance.owner.capital_return_reversal','finance.owner.capital_return_reversal.retire') AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
CREATE POLICY return_reversal_operation_claim ON crest_private.operations FOR INSERT TO crest_finance_account_owner WITH CHECK(command_type IN('finance.owner.capital_return_reversal','finance.owner.capital_return_reversal.retire') AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND created_by=actor_id AND state='pending' AND schema_version=1 AND origin='manual' AND import_row_id IS NULL);
CREATE POLICY return_reversal_operation_finish ON crest_private.operations FOR UPDATE TO crest_finance_account_owner USING(command_type IN('finance.owner.capital_return_reversal','finance.owner.capital_return_reversal.retire') AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND state='pending') WITH CHECK(command_type IN('finance.owner.capital_return_reversal','finance.owner.capital_return_reversal.retire') AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND state='committed');
CREATE POLICY return_reversal_operation_integrity ON crest_private.operations FOR SELECT TO crest_finance_integrity_owner USING(command_type IN('finance.owner.capital_return_reversal','finance.owner.capital_return_reversal.retire'));
CREATE POLICY return_reversal_audit_integrity ON crest_private.audit_events FOR SELECT TO crest_finance_integrity_owner USING(entity_kind='owner_capital_return_reversals');
CREATE POLICY return_reversal_audit_append ON crest_private.audit_events FOR INSERT TO crest_finance_account_owner WITH CHECK(entity_kind='owner_capital_return_reversals' AND action='record' AND entity_version=1 AND origin='manual' AND import_row_id IS NULL AND reason IS NOT NULL AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND created_by=actor_id);
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner,crest_finance_account_owner;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
RESET ROLE;
SET LOCAL ROLE crest_finance_integrity_owner;
DO $fee$ DECLARE definition text;needle text:='(to_jsonb(e)-''owner_settlement_id''-''owner_funding_correction_id'')';BEGIN
 SELECT pg_get_functiondef(p.oid) INTO definition FROM pg_proc p WHERE p.oid='crest_private.embedded_fee_line(uuid,uuid,uuid)'::regprocedure AND p.proowner='crest_finance_integrity_owner'::regrole;
 IF definition IS NULL OR strpos(definition,needle)=0 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='RETURN_REVERSAL_FEE_BASELINE_REQUIRED';END IF;
 EXECUTE replace(definition,needle,'(to_jsonb(e)-''owner_settlement_id''-''owner_funding_correction_id''-''owner_capital_return_reversal_id'')');
END $fee$;
CREATE FUNCTION crest_private.owner_return_reversal_slices(value jsonb) RETURNS numeric LANGUAGE plpgsql IMMUTABLE SET search_path=pg_catalog,pg_temp AS $slices$
DECLARE item jsonb;total numeric:=0;BEGIN
 IF jsonb_typeof(value) IS DISTINCT FROM 'array' OR jsonb_array_length(value) NOT BETWEEN 1 AND 256 OR octet_length(value::text)>65536 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='RETURN_REVERSAL_SELECTION_REQUIRED';END IF;
 FOR item IN SELECT jsonb_array_elements(value) LOOP
  IF jsonb_typeof(item) IS DISTINCT FROM 'object' OR NOT item?&ARRAY['originalMovementId','offsetCents','cents'] OR item-ARRAY['originalMovementId','offsetCents','cents']<>'{}'::jsonb
   OR jsonb_typeof(item->'originalMovementId') IS DISTINCT FROM 'string' OR item->>'originalMovementId'!~'^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
   OR jsonb_typeof(item->'offsetCents') IS DISTINCT FROM 'string' OR item->>'offsetCents'!~'^(0|[1-9][0-9]{0,18})$' OR jsonb_typeof(item->'cents') IS DISTINCT FROM 'string' OR item->>'cents'!~'^[1-9][0-9]{0,18}$'
  THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='RETURN_REVERSAL_SELECTION_REQUIRED';END IF;
  IF(item->>'offsetCents')::numeric+(item->>'cents')::numeric>9223372036854775807 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='RETURN_REVERSAL_SELECTION_REQUIRED';END IF;
  total:=total+(item->>'cents')::numeric;
 END LOOP;
 IF total>9223372036854775807 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='RETURN_REVERSAL_SELECTION_REQUIRED';END IF;RETURN total;
END $slices$;
CREATE OR REPLACE FUNCTION crest_private.verify_owner_custody_range_movements(business uuid) RETURNS void
LANGUAGE plpgsql SET search_path=pg_catalog,pg_temp SET row_security=on AS $capacity$
DECLARE origin record;movement record;available int8multirange;selected int8range;BEGIN
 IF EXISTS(SELECT FROM crest.owner_custody_range_movements r LEFT JOIN crest.owner_custody_consumptions x ON(x.business_id,x.id)=(r.business_id,r.source_consumption_id)
 LEFT JOIN crest.owner_custody_movements m ON(m.business_id,m.id)=(r.business_id,r.movement_id)
 WHERE r.business_id=business AND r.kind='consume' AND(x.id IS NULL OR m.id IS NULL OR(r.lot_id,r.movement_id,r.event_id,r.channel_id,r.owner_actor_id,r.account_id,r.offset_cents,r.cents,m.direction)
 IS DISTINCT FROM(x.lot_id,x.movement_id,m.event_id,m.channel_id,m.owner_actor_id,m.account_id,x.offset_cents,x.cents,'decrease'::text)))
 OR EXISTS(SELECT FROM crest.owner_custody_consumptions x LEFT JOIN crest.owner_custody_range_movements r ON(r.business_id,r.source_consumption_id)=(x.business_id,x.id) WHERE x.business_id=business AND r.id IS NULL)
 OR EXISTS(SELECT FROM crest.owner_custody_range_movements r LEFT JOIN crest.owner_custody_range_movements original ON(original.business_id,original.id)=(r.business_id,r.restoration_of_id)
 LEFT JOIN crest.owner_capital_return_reversals c ON(c.business_id,c.id)=(r.business_id,r.source_return_reversal_id)
 LEFT JOIN crest.financial_events oe ON(oe.business_id,oe.id)=(original.business_id,original.event_id)
 LEFT JOIN crest.financial_events re ON(re.business_id,re.id)=(r.business_id,r.event_id)
 LEFT JOIN crest.atomic_finance_groups og ON(og.business_id,og.id)=(oe.business_id,oe.group_id)
 LEFT JOIN crest.atomic_finance_groups rg ON(rg.business_id,rg.id)=(re.business_id,re.group_id)
 LEFT JOIN crest.owner_custody_movements m ON(m.business_id,m.id)=(r.business_id,r.movement_id)
 WHERE r.business_id=business AND r.kind='restore' AND(original.id IS NULL OR c.id IS NULL OR oe.id IS NULL OR re.id IS NULL OR og.id IS NULL OR rg.id IS NULL OR m.id IS NULL OR original.kind<>'consume'
 OR(oe.owner_settlement_id,re.owner_capital_return_reversal_id,m.event_id,m.cause,m.direction,m.flow,m.cents) IS DISTINCT FROM(c.original_settlement_id,c.id,re.id,'capital_return_reversal'::text,'increase'::text,'noncash_designation'::text,c.cents)
 OR(r.lot_id,r.channel_id,r.owner_actor_id,r.account_id) IS DISTINCT FROM(original.lot_id,original.channel_id,original.owner_actor_id,original.account_id)
 OR(m.channel_id,m.owner_actor_id,m.account_id) IS DISTINCT FROM(r.channel_id,r.owner_actor_id,r.account_id)
 OR r.offset_cents<original.offset_cents OR r.offset_cents::numeric+r.cents::numeric>original.offset_cents::numeric+original.cents
 OR(oe.effective_on,og.commit_sequence,oe.event_sequence)>=(re.effective_on,rg.commit_sequence,re.event_sequence)))
 OR EXISTS(SELECT FROM crest.owner_custody_range_movements a JOIN crest.owner_custody_range_movements b ON(b.business_id,b.restoration_of_id,b.kind)=(a.business_id,a.restoration_of_id,'restore') AND a.id<>b.id
 WHERE a.business_id=business AND a.kind='restore' AND a.offset_cents::numeric<b.offset_cents::numeric+b.cents AND b.offset_cents::numeric<a.offset_cents::numeric+a.cents)
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_CUSTODY_RANGE_CAPACITY_REQUIRED';END IF;
 FOR origin IN SELECT l.*,m.channel_id,m.owner_actor_id,m.account_id,e.effective_on,g.commit_sequence,e.event_sequence,CASE WHEN m.cause='opening' THEN 0 ELSE 1 END AS phase FROM crest.owner_custody_lots l JOIN crest.owner_custody_movements m ON(m.business_id,m.id)=(l.business_id,l.movement_id) JOIN crest.financial_events e ON(e.business_id,e.id)=(m.business_id,m.event_id) JOIN crest.atomic_finance_groups g ON(g.business_id,g.id)=(e.business_id,e.group_id) WHERE l.business_id=business LOOP
  available:=int8multirange(int8range(0,origin.cents,'[)'));
  FOR movement IN SELECT r.*,e.effective_on,g.commit_sequence,e.event_sequence FROM crest.owner_custody_range_movements r JOIN crest.financial_events e ON(e.business_id,e.id)=(r.business_id,r.event_id) JOIN crest.atomic_finance_groups g ON(g.business_id,g.id)=(e.business_id,e.group_id) WHERE(r.business_id,r.lot_id)=(business,origin.id) ORDER BY e.effective_on,g.commit_sequence,e.event_sequence,r.id LOOP
   selected:=int8range(movement.offset_cents,movement.offset_cents+movement.cents,'[)');
   IF movement.offset_cents::numeric+movement.cents>origin.cents OR(movement.channel_id,movement.owner_actor_id,movement.account_id) IS DISTINCT FROM(origin.channel_id,origin.owner_actor_id,origin.account_id)
    OR(origin.effective_on,origin.phase,origin.commit_sequence,origin.event_sequence)>=(movement.effective_on,1,movement.commit_sequence,movement.event_sequence) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_CUSTODY_RANGE_CAPACITY_REQUIRED';END IF;
   IF movement.kind='consume' THEN
    IF NOT available @> selected THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_CUSTODY_RANGE_CAPACITY_REQUIRED';END IF;available:=available-int8multirange(selected);
   ELSIF movement.kind='restore' THEN
    IF available && selected THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_CUSTODY_RANGE_CAPACITY_REQUIRED';END IF;available:=available+int8multirange(selected);
   ELSE RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_CUSTODY_RANGE_CAPACITY_REQUIRED';END IF;
  END LOOP;
 END LOOP;
END $capacity$;
CREATE FUNCTION crest_private.verify_owner_return_restoration_ranges(business uuid) RETURNS void LANGUAGE plpgsql SET search_path=pg_catalog,pg_temp SET row_security=on AS $ranges$
BEGIN
 IF EXISTS(SELECT FROM crest.owner_contribution_movements r LEFT JOIN crest.owner_contribution_movements original ON(original.business_id,original.id)=(r.business_id,r.restoration_of_id)
 LEFT JOIN crest.owner_capital_return_reversals c ON(c.business_id,c.id)=(r.business_id,r.source_return_reversal_id)
 LEFT JOIN crest.financial_events oe ON(oe.business_id,oe.id)=(original.business_id,original.event_id)
 LEFT JOIN crest.financial_events re ON(re.business_id,re.id)=(r.business_id,r.event_id)
 LEFT JOIN crest.atomic_finance_groups og ON(og.business_id,og.id)=(oe.business_id,oe.group_id)
 LEFT JOIN crest.atomic_finance_groups rg ON(rg.business_id,rg.id)=(re.business_id,re.group_id)
 WHERE r.business_id=business AND r.kind='capital_return_restore' AND(original.id IS NULL OR c.id IS NULL OR oe.id IS NULL OR re.id IS NULL OR og.id IS NULL OR rg.id IS NULL OR original.kind<>'capital_return'
 OR(oe.owner_settlement_id,re.owner_capital_return_reversal_id,r.contribution_lot_id,r.owner_actor_id,r.account_id) IS DISTINCT FROM(c.original_settlement_id,c.id,original.contribution_lot_id,original.owner_actor_id,original.account_id)
 OR r.offset_cents<original.offset_cents OR r.offset_cents::numeric+r.cents>original.offset_cents::numeric+original.cents
 OR(oe.effective_on,og.commit_sequence,oe.event_sequence)>=(re.effective_on,rg.commit_sequence,re.event_sequence)))
 OR EXISTS(SELECT FROM crest.owner_contribution_movements a JOIN crest.owner_contribution_movements b ON(b.business_id,b.restoration_of_id,b.kind)=(a.business_id,a.restoration_of_id,'capital_return_restore') AND a.id<>b.id
 WHERE a.business_id=business AND a.kind='capital_return_restore' AND a.offset_cents::numeric<b.offset_cents::numeric+b.cents AND b.offset_cents::numeric<a.offset_cents::numeric+a.cents)
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_RETURN_ALREADY_RESTORED';END IF;
END $ranges$;
DO $replay$ DECLARE definition text;needle text;BEGIN
 SELECT pg_get_functiondef(p.oid) INTO definition FROM pg_proc p WHERE p.oid='crest_private.verify_owner_contribution_movements(uuid)'::regprocedure AND p.proowner='crest_finance_integrity_owner'::regrole;
 needle:='ELSIF movement.kind=''conversion_restore'' THEN';
 IF definition IS NULL OR strpos(definition,needle)=0 OR strpos(definition,'PERFORM crest_private.verify_owner_contribution_return_sources(business);')=0 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='RETURN_REVERSAL_REPLAY_BASELINE_REQUIRED';END IF;
 definition:=replace(definition,needle,'ELSIF movement.kind IN(''conversion_restore'',''capital_return_restore'') THEN');
 EXECUTE replace(definition,'PERFORM crest_private.verify_owner_contribution_return_sources(business);','PERFORM crest_private.verify_owner_contribution_return_sources(business);PERFORM crest_private.verify_owner_return_restoration_ranges(business);');
 -- Preserve source, origin and dated-balance checks; chronological replay replaces permanent overlap.
 SELECT pg_get_functiondef(p.oid) INTO definition FROM pg_proc p WHERE p.oid='crest_private.verify_owner_custody_ranges(uuid)'::regprocedure AND p.proowner='crest_finance_integrity_owner'::regrole;
 needle:=$old$ OR EXISTS(SELECT FROM crest.owner_custody_consumptions a JOIN crest.owner_custody_consumptions b ON b.business_id=a.business_id AND b.lot_id=a.lot_id AND a.id<>b.id
 WHERE a.business_id=business AND a.offset_cents::numeric<b.offset_cents::numeric+b.cents::numeric AND b.offset_cents::numeric<a.offset_cents::numeric+a.cents::numeric)$old$;
 IF definition IS NULL OR strpos(definition,needle)=0 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='RETURN_REVERSAL_CUSTODY_BASELINE_REQUIRED';END IF;
 definition:=replace(definition,needle,'');EXECUTE replace(definition,'BEGIN','BEGIN PERFORM crest_private.verify_owner_custody_range_movements(business);');
 SELECT pg_get_functiondef(p.oid) INTO definition FROM pg_proc p WHERE p.oid='crest_private.verify_owner_capital_return(uuid,uuid)'::regprocedure AND p.proowner='crest_finance_integrity_owner'::regrole;
 needle:=' OR EXISTS(SELECT FROM crest.owner_contribution_consumptions a JOIN crest.owner_contribution_consumptions b ON b.business_id=a.business_id AND b.contribution_lot_id=a.contribution_lot_id AND a.id<>b.id WHERE a.business_id=business AND a.offset_cents::numeric<b.offset_cents::numeric+b.cents AND b.offset_cents::numeric<a.offset_cents::numeric+a.cents)';
 IF definition IS NULL OR strpos(definition,needle)=0 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='RETURN_REVERSAL_CAPITAL_BASELINE_REQUIRED';END IF;
 definition:=replace(definition,needle,'');EXECUTE replace(definition,'BEGIN','BEGIN PERFORM crest_private.verify_owner_contribution_movements(business);');
END $replay$;
CREATE FUNCTION crest_private.owner_capital_return_reversal_snapshot(c crest.owner_capital_return_reversals) RETURNS jsonb LANGUAGE sql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on AS $snapshot$
 SELECT jsonb_build_object('schemaVersion',1,'kind',c.correction_kind,'businessId',c.business_id,'operationId',c.operation_id,'reversalId',c.id,'originalSettlementId',c.original_settlement_id,'eventId',e.id,'actualOn',to_char(c.actual_on,'YYYY-MM-DD'),'cents',c.cents::text,'custodySlices',c.custody_slices,'contributionSlices',c.contribution_slices,'originalExternalEvidenceId',c.original_external_evidence_id,'evidenceDisposition','erroneous_no_movement','evidence',c.evidence,'reason',c.reason,'confirmed',c.confirmed)
 FROM crest.financial_events e WHERE(e.business_id,e.owner_capital_return_reversal_id)=(c.business_id,c.id);
$snapshot$;
CREATE FUNCTION crest_private.verify_owner_capital_return_reversal(business uuid,event uuid) RETURNS void LANGUAGE plpgsql SET search_path=pg_catalog,pg_temp SET row_security=on AS $verify$
DECLARE c crest.owner_capital_return_reversals;s crest.owner_settlements;e crest.financial_events;original crest.financial_events;g crest.atomic_finance_groups;og crest.atomic_finance_groups;v crest.money_channel_versions;m crest.owner_custody_movements;receipt jsonb;journal uuid;BEGIN
 SELECT * INTO STRICT e FROM crest.financial_events WHERE business_id=$1 AND id=$2;
 SELECT * INTO STRICT c FROM crest.owner_capital_return_reversals WHERE business_id=$1 AND id=e.owner_capital_return_reversal_id;
 SELECT * INTO STRICT s FROM crest.owner_settlements WHERE business_id=$1 AND id=c.original_settlement_id;
 SELECT * INTO STRICT original FROM crest.financial_events WHERE business_id=$1 AND owner_settlement_id=s.id;
 SELECT * INTO STRICT g FROM crest.atomic_finance_groups WHERE business_id=$1 AND id=e.group_id;
 SELECT * INTO STRICT og FROM crest.atomic_finance_groups WHERE business_id=$1 AND id=original.group_id;
 SELECT * INTO STRICT v FROM crest.money_channel_versions WHERE business_id=$1 AND id=s.channel_version_id;
 SELECT * INTO STRICT m FROM crest.owner_custody_movements WHERE business_id=$1 AND event_id=e.id;
 PERFORM crest_private.verify_owner_capital_return(business,original.id);
 IF(s.kind,c.correction_kind,e.template,e.template_version,e.event_sequence,e.effective_on,c.confirmed) IS DISTINCT FROM('capital_return'::text,'erroneous_no_movement'::text,'P21'::text,4,1,c.actual_on,true)
 OR(c.operation_id,c.created_by) IS DISTINCT FROM(g.operation_id,g.created_by) OR c.cents>s.cents OR c.actual_on>(e.posted_at AT TIME ZONE e.time_zone)::date
 OR(original.effective_on,og.commit_sequence,original.event_sequence)>=(e.effective_on,g.commit_sequence,e.event_sequence)
 OR c.original_external_evidence_id IS DISTINCT FROM s.external_evidence_id
 OR NOT crest_private.recorded_financial_period_valid(e.business_id,e.period_id,e.time_zone,e.effective_on,e.period_generation,e.reopened_generation)
 OR(m.channel_id,m.channel_version_id,m.owner_actor_id,m.account_id,m.cause,m.direction,m.flow,m.cents) IS DISTINCT FROM(v.channel_id,v.id,s.owner_actor_id,v.account_id,'capital_return_reversal'::text,'increase'::text,'noncash_designation'::text,c.cents)
 OR m.evidence_id IS NOT NULL OR m.opening_component_id IS NOT NULL
 OR crest_private.owner_return_reversal_slices(c.custody_slices)<>c.cents OR crest_private.owner_return_reversal_slices(c.contribution_slices)<>c.cents
 OR EXISTS(SELECT FROM crest.money_movements WHERE business_id=$1 AND event_id=$2)
 OR EXISTS(SELECT FROM crest.owner_custody_lots WHERE business_id=$1 AND movement_id=m.id)
 OR EXISTS(SELECT FROM crest.owner_custody_consumptions WHERE business_id=$1 AND movement_id=m.id)
 OR(SELECT count(*) FROM crest.owner_custody_range_movements r WHERE(r.business_id,r.source_return_reversal_id)=(business,c.id))<>jsonb_array_length(c.custody_slices)
 OR EXISTS(SELECT FROM jsonb_array_elements(c.custody_slices) item WHERE NOT EXISTS(SELECT FROM crest.owner_custody_range_movements r WHERE(r.business_id,r.source_return_reversal_id,r.movement_id,r.event_id,r.kind,r.restoration_of_id::text,r.offset_cents::text,r.cents::text)=(business,c.id,m.id,e.id,'restore',item->>'originalMovementId',item->>'offsetCents',item->>'cents')))
 OR(SELECT count(*) FROM crest.owner_contribution_movements r WHERE(r.business_id,r.source_return_reversal_id)=(business,c.id))<>jsonb_array_length(c.contribution_slices)
 OR EXISTS(SELECT FROM jsonb_array_elements(c.contribution_slices) item WHERE NOT EXISTS(SELECT FROM crest.owner_contribution_movements r WHERE(r.business_id,r.source_return_reversal_id,r.event_id,r.kind,r.restoration_of_id::text,r.offset_cents::text,r.cents::text)=(business,c.id,e.id,'capital_return_restore',item->>'originalMovementId',item->>'offsetCents',item->>'cents')))
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_RETURN_REVERSAL_SOURCE_REQUIRED';END IF;
 PERFORM crest_private.verify_owner_custody_range_movements(business);
 SELECT id INTO STRICT journal FROM crest.journal_entries WHERE business_id=$1 AND event_id=$2;
 IF(SELECT count(*) FROM crest.journal_entries WHERE business_id=$1 AND event_id=$2)<>1 OR(SELECT count(*) FROM crest.journal_lines WHERE business_id=$1 AND entry_id=journal)<>2
 OR NOT EXISTS(SELECT FROM crest.journal_lines WHERE business_id=$1 AND entry_id=journal AND purpose='owner_capital_return_restore' AND account_id=s.account_id AND fixed_mapping_id=s.mapping_id AND credit_cents=c.cents AND debit_cents=0)
 OR NOT EXISTS(SELECT FROM crest.journal_lines WHERE business_id=$1 AND entry_id=journal AND purpose='owner_capital_return_restore_custody' AND account_id=v.account_id AND custody_movement_id=m.id AND debit_cents=c.cents AND credit_cents=0)
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_RETURN_REVERSAL_JOURNAL_REQUIRED';END IF;
 receipt:=crest_private.owner_capital_return_reversal_snapshot(c);
 IF NOT EXISTS(SELECT FROM crest_private.operations o JOIN crest_private.audit_events a ON(a.business_id,a.operation_id,a.actor_id)=(o.business_id,o.operation_id,o.actor_id)
 WHERE(o.business_id,o.operation_id,o.actor_id,o.command_type,o.state,o.recovery_epoch,o.schema_version,o.result_schema_version)=(business,c.operation_id,c.created_by,'finance.owner.capital_return_reversal','committed',g.recovery_epoch,1,1)
 AND o.result=receipt AND o.payload_hash=encode(sha256(convert_to(jsonb_build_array('finance.owner.capital_return_reversal',1,business,c.created_by,g.recovery_epoch,c.id,c.original_settlement_id,c.actual_on,c.correction_kind,c.custody_slices,c.contribution_slices,c.evidence,c.reason,c.confirmed)::text,'UTF8')),'hex')
 AND(a.entity_kind,a.entity_id,a.entity_version,a.action,a.reason)=('owner_capital_return_reversals',c.id,1,'record',c.reason) AND a.delta=jsonb_build_object('schemaVersion',1,'before',NULL,'after',receipt))
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_RETURN_REVERSAL_AUDIT_REQUIRED';END IF;
END $verify$;
ALTER FUNCTION crest_private.verify_finance_event_posting(uuid,uuid) RENAME TO verify_finance_event_before_capital_return_reversal;
CREATE FUNCTION crest_private.verify_finance_event_posting(requested_business uuid,requested_event uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $dispatch$
BEGIN IF EXISTS(SELECT FROM crest.financial_events WHERE business_id=$1 AND id=$2 AND owner_capital_return_reversal_id IS NOT NULL) THEN PERFORM crest_private.verify_owner_capital_return_reversal($1,$2);ELSE PERFORM crest_private.verify_finance_event_before_capital_return_reversal($1,$2);END IF;END $dispatch$;
DO $sources$ DECLARE definition text;needle text:='m.cause NOT IN(''opening'',''receipt'',''cost'',''owner_reimbursement'',''capital_return'')';BEGIN
 SELECT pg_get_functiondef(p.oid) INTO definition FROM pg_proc p WHERE p.oid='crest_private.verify_owner_custody_sources(uuid)'::regprocedure AND p.proowner='crest_finance_integrity_owner'::regrole;
 IF definition IS NULL OR strpos(definition,needle)=0 OR strpos(definition,'CASE WHEN m.direction=''increase'' THEN m.cents::numeric ELSE 0 END')=0 OR strpos(definition,'PERFORM crest_private.verify_owner_custody_ranges(business);')=0 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='RETURN_REVERSAL_SOURCE_BASELINE_REQUIRED';END IF;
 definition:=replace(definition,needle,'m.cause NOT IN(''opening'',''receipt'',''cost'',''owner_reimbursement'',''capital_return'',''capital_return_reversal'')');
 definition:=replace(definition,'CASE WHEN m.direction=''increase'' THEN m.cents::numeric ELSE 0 END','CASE WHEN m.direction=''increase'' AND m.cause<>''capital_return_reversal'' THEN m.cents::numeric ELSE 0 END');
 EXECUTE replace(definition,'PERFORM crest_private.verify_owner_custody_ranges(business);','PERFORM crest_private.verify_owner_custody_ranges(business); FOR receipt_event IN SELECT e.id FROM crest.financial_events e WHERE e.business_id=business AND e.owner_capital_return_reversal_id IS NOT NULL LOOP PERFORM crest_private.verify_owner_capital_return_reversal(business,receipt_event);END LOOP;');
END $sources$;
CREATE FUNCTION crest_private.check_owner_return_reversal_row() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $row$
DECLARE event uuid;BEGIN
 FOR event IN SELECT e.id FROM crest.financial_events e WHERE e.business_id=NEW.business_id AND e.owner_capital_return_reversal_id IS NOT NULL LOOP PERFORM crest_private.verify_owner_capital_return_reversal(NEW.business_id,event);END LOOP;
 IF TG_TABLE_NAME='owner_capital_return_reversals' AND NOT EXISTS(SELECT FROM crest.financial_events e WHERE(e.business_id,e.owner_capital_return_reversal_id)=(NEW.business_id,NEW.id)) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_RETURN_REVERSAL_SOURCE_REQUIRED';END IF;
 RETURN NULL;
END $row$;
REVOKE ALL ON FUNCTION crest_private.owner_return_reversal_slices(jsonb),crest_private.verify_owner_custody_range_movements(uuid),crest_private.verify_owner_return_restoration_ranges(uuid),crest_private.owner_capital_return_reversal_snapshot(crest.owner_capital_return_reversals),crest_private.verify_owner_capital_return_reversal(uuid,uuid),crest_private.verify_finance_event_posting(uuid,uuid),crest_private.check_owner_return_reversal_row() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.owner_return_reversal_slices(jsonb),crest_private.owner_capital_return_reversal_snapshot(crest.owner_capital_return_reversals) TO crest_finance_account_owner;
GRANT EXECUTE ON FUNCTION crest_private.check_owner_return_reversal_row() TO crest_schema_owner;
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
CREATE CONSTRAINT TRIGGER capital_return_reversal_complete AFTER INSERT ON crest.owner_capital_return_reversals DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION crest_private.check_owner_return_reversal_row();
CREATE CONSTRAINT TRIGGER capital_return_reversal_custody_complete AFTER INSERT ON crest.owner_custody_range_movements DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION crest_private.check_owner_return_reversal_row();
CREATE CONSTRAINT TRIGGER capital_return_reversal_contribution_complete AFTER INSERT ON crest.owner_contribution_movements DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION crest_private.check_owner_return_reversal_row();
RESET ROLE;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.reverse_fictional_owner_capital_return(
 credential_hash bytea,expected_session uuid,expected_actor uuid,expected_issuer text,expected_subject uuid,expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,
 expected_epoch uuid,requested_operation uuid,requested_reversal uuid,original_settlement uuid,actual_on date,correction_kind text,custody_slices jsonb,contribution_slices jsonb,evidence jsonb,reason text,confirmed boolean
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $post$
DECLARE auth jsonb;digest text;claimed uuid;saved record;s crest.owner_settlements;v crest.money_channel_versions;period record;c crest.owner_capital_return_reversals;gross numeric;post_group uuid;post_event uuid;post_movement uuid;post_journal uuid;receipt jsonb;BEGIN
 IF requested_operation IS NULL OR requested_reversal IS NULL OR original_settlement IS NULL OR actual_on IS NULL OR actual_on<DATE '1900-01-01' OR actual_on>DATE '9999-12-31' OR correction_kind IS DISTINCT FROM 'erroneous_no_movement' OR confirmed IS DISTINCT FROM true
 OR reason IS NULL OR char_length(reason) NOT BETWEEN 1 AND 1000 OR reason<>btrim(reason) OR reason~'[[:cntrl:]]'
 OR jsonb_typeof(evidence) IS DISTINCT FROM 'object' OR NOT evidence?&ARRAY['reference','sha256'] OR evidence-ARRAY['reference','sha256']<>'{}'::jsonb OR jsonb_typeof(evidence->'reference') IS DISTINCT FROM 'string' OR char_length(evidence->>'reference') NOT BETWEEN 1 AND 1000 OR evidence->>'reference'<>btrim(evidence->>'reference') OR evidence->>'reference'~'[[:cntrl:]]' OR jsonb_typeof(evidence->'sha256') IS DISTINCT FROM 'string' OR evidence->>'sha256'!~'^[0-9a-f]{64}$'
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='RETURN_REVERSAL_REVIEW_REQUIRED';END IF;
 gross:=crest_private.owner_return_reversal_slices(custody_slices);IF gross<>crest_private.owner_return_reversal_slices(contribution_slices) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='RETURN_REVERSAL_EXACT_PAIR_REQUIRED';END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);auth:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 PERFORM set_config('crest.business_id',requested_business::text,true),set_config('crest.actor_id',expected_actor::text,true),set_config('crest.operation_id',requested_operation::text,true);
 digest:=encode(sha256(convert_to(jsonb_build_array('finance.owner.capital_return_reversal',1,requested_business,expected_actor,expected_epoch,requested_reversal,original_settlement,actual_on,correction_kind,custody_slices,contribution_slices,evidence,reason,confirmed)::text,'UTF8')),'hex');
 INSERT INTO crest_private.operations(business_id,operation_id,actor_id,command_type,schema_version,recovery_epoch,payload_hash,created_by,origin) VALUES(requested_business,requested_operation,expected_actor,'finance.owner.capital_return_reversal',1,expected_epoch,digest,expected_actor,'manual') ON CONFLICT(business_id,operation_id) DO NOTHING RETURNING id INTO claimed;
 IF claimed IS NULL THEN SELECT o.* INTO saved FROM crest_private.operations o WHERE o.business_id=requested_business AND o.operation_id=requested_operation AND o.actor_id=expected_actor AND o.command_type='finance.owner.capital_return_reversal' AND o.state='committed';IF NOT FOUND OR(saved.payload_hash,saved.recovery_epoch) IS DISTINCT FROM(digest,expected_epoch) THEN RETURN jsonb_build_object('state','conflict','reason','operation');END IF;PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);RETURN jsonb_build_object('state','committed','receipt',saved.result);END IF;
 PERFORM id FROM crest_private.finance_controls WHERE business_id=requested_business FOR UPDATE;IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='FINANCE_ACCOUNT_SETUP_REQUIRED';END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 SELECT * INTO s FROM crest.owner_settlements WHERE business_id=requested_business AND id=original_settlement AND kind='capital_return';
 IF s.id IS NULL OR gross>s.cents OR actual_on<s.actual_on OR actual_on>(clock_timestamp() AT TIME ZONE(auth->>'timezone'))::date THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='RETURN_REVERSAL_ORIGINAL_REQUIRED';END IF;
 SELECT * INTO STRICT v FROM crest.money_channel_versions WHERE business_id=requested_business AND id=s.channel_version_id;
 SELECT * INTO STRICT period FROM crest_private.require_open_accounting_period(requested_business,actual_on,auth->>'timezone');
 -- Retain historical accounts/mappings/channel even if no longer active. No new money evidence.
 INSERT INTO crest.owner_capital_return_reversals(id,business_id,original_settlement_id,actual_on,cents,correction_kind,custody_slices,contribution_slices,evidence,reason,confirmed,original_external_evidence_id,operation_id,created_by) VALUES(requested_reversal,requested_business,s.id,actual_on,gross::bigint,correction_kind,custody_slices,contribution_slices,evidence,reason,confirmed,s.external_evidence_id,requested_operation,expected_actor) RETURNING * INTO c;
 INSERT INTO crest.atomic_finance_groups(business_id,commit_sequence,recovery_epoch,created_by,operation_id) SELECT requested_business,coalesce(max(commit_sequence),0)+1,expected_epoch,expected_actor,requested_operation FROM crest.atomic_finance_groups WHERE business_id=requested_business RETURNING id INTO post_group;
 INSERT INTO crest.financial_events(business_id,group_id,event_sequence,owner_capital_return_reversal_id,period_id,period_generation,effective_on,time_zone,template,template_version) VALUES(requested_business,post_group,1,c.id,period.period_id,period.generation,actual_on,auth->>'timezone','P21',4) RETURNING id INTO post_event;
 INSERT INTO crest.owner_custody_movements(business_id,event_id,channel_id,channel_version_id,account_id,owner_actor_id,direction,cause,flow,cents) VALUES(requested_business,post_event,v.channel_id,v.id,v.account_id,s.owner_actor_id,'increase','capital_return_reversal','noncash_designation',gross::bigint) RETURNING id INTO post_movement;
 INSERT INTO crest.owner_custody_range_movements(business_id,lot_id,movement_id,event_id,channel_id,owner_actor_id,account_id,kind,offset_cents,cents,restoration_of_id,source_return_reversal_id)
 SELECT requested_business,r.lot_id,post_movement,post_event,r.channel_id,r.owner_actor_id,r.account_id,'restore',(item->>'offsetCents')::bigint,(item->>'cents')::bigint,r.id,c.id FROM jsonb_array_elements(custody_slices) item JOIN crest.owner_custody_range_movements r ON(r.business_id,r.id)=(requested_business,(item->>'originalMovementId')::uuid);
 INSERT INTO crest.owner_contribution_movements(business_id,contribution_lot_id,event_id,owner_actor_id,account_id,kind,offset_cents,cents,restoration_of_id,source_return_reversal_id)
 SELECT requested_business,r.contribution_lot_id,post_event,r.owner_actor_id,r.account_id,'capital_return_restore',(item->>'offsetCents')::bigint,(item->>'cents')::bigint,r.id,c.id FROM jsonb_array_elements(contribution_slices) item JOIN crest.owner_contribution_movements r ON(r.business_id,r.id)=(requested_business,(item->>'originalMovementId')::uuid);
 INSERT INTO crest.journal_entries(business_id,event_id,entry_sequence) VALUES(requested_business,post_event,1) RETURNING id INTO post_journal;
 INSERT INTO crest.journal_lines(business_id,entry_id,account_id,fixed_mapping_id,purpose,debit_cents,credit_cents) VALUES(requested_business,post_journal,s.account_id,s.mapping_id,'owner_capital_return_restore',0,gross::bigint);
 INSERT INTO crest.journal_lines(business_id,entry_id,account_id,custody_movement_id,purpose,debit_cents,credit_cents) VALUES(requested_business,post_journal,v.account_id,post_movement,'owner_capital_return_restore_custody',gross::bigint,0);
 receipt:=crest_private.owner_capital_return_reversal_snapshot(c);
 INSERT INTO crest_private.audit_events(business_id,operation_id,actor_id,created_by,entity_kind,entity_id,entity_version,action,reason,delta,origin) VALUES(requested_business,requested_operation,expected_actor,expected_actor,'owner_capital_return_reversals',c.id,1,'record',reason,jsonb_build_object('schemaVersion',1,'before',NULL,'after',receipt),'manual');
 UPDATE crest_private.operations SET state='committed',result_schema_version=1,result=receipt WHERE business_id=requested_business AND operation_id=requested_operation;
 RETURN jsonb_build_object('state','committed','receipt',receipt);
END $post$;
CREATE FUNCTION crest_commands.lookup_fictional_owner_capital_return_reversal(
 credential_hash bytea,expected_session uuid,expected_actor uuid,expected_issuer text,expected_subject uuid,expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,
 original_epoch uuid,original_operation uuid,original_reversal uuid
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $lookup$
DECLARE saved record;c crest.owner_capital_return_reversals;retained jsonb;BEGIN
 IF original_epoch IS NULL OR original_operation IS NULL OR original_reversal IS NULL THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='RETURN_REVERSAL_REVIEW_REQUIRED';END IF;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 PERFORM set_config('crest.business_id',requested_business::text,true),set_config('crest.actor_id',expected_actor::text,true),set_config('crest.operation_id',original_operation::text,true);
 SELECT * INTO saved FROM crest_private.operations WHERE business_id=requested_business AND operation_id=original_operation AND actor_id=expected_actor AND command_type IN('finance.owner.capital_return_reversal','finance.owner.capital_return_reversal.retire') AND state='committed';
 IF NOT FOUND THEN RETURN jsonb_build_object('state','absent');END IF;
 IF saved.command_type='finance.owner.capital_return_reversal.retire' THEN
  IF(saved.result->>'originalEpoch',saved.result->>'reversalId') IS DISTINCT FROM(original_epoch::text,original_reversal::text) THEN RETURN jsonb_build_object('state','conflict','reason','operation');END IF;
  SELECT a.delta INTO retained FROM crest_private.audit_events a WHERE(a.business_id,a.operation_id,a.actor_id,a.entity_kind,a.entity_id,a.action,a.reason)=(requested_business,original_operation,expected_actor,'operations',saved.id,'retire',saved.result->>'reason');
  IF saved.result->>'reviewEpoch' IS DISTINCT FROM saved.recovery_epoch::text OR saved.payload_hash IS DISTINCT FROM encode(sha256(convert_to((saved.result||jsonb_build_object('actorId',expected_actor))::text,'UTF8')),'hex') OR retained IS DISTINCT FROM jsonb_build_object('schemaVersion',1,'before',NULL,'after',saved.result) OR EXISTS(SELECT FROM crest.owner_capital_return_reversals WHERE business_id=requested_business AND operation_id=original_operation) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='RETURN_REVERSAL_RETIREMENT_REQUIRED';END IF;
  RETURN jsonb_build_object('state','retired','receipt',saved.result);
 END IF;
 SELECT * INTO c FROM crest.owner_capital_return_reversals WHERE business_id=requested_business AND operation_id=original_operation;
 IF(saved.recovery_epoch,c.id) IS DISTINCT FROM(original_epoch,original_reversal) THEN RETURN jsonb_build_object('state','conflict','reason','operation');END IF;
 IF saved.result IS DISTINCT FROM crest_private.owner_capital_return_reversal_snapshot(c) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_RETURN_REVERSAL_SOURCE_REQUIRED';END IF;
 RETURN jsonb_build_object('state','committed','receipt',saved.result);
END $lookup$;
CREATE FUNCTION crest_commands.retire_fictional_owner_capital_return_reversal(
 credential_hash bytea,expected_session uuid,expected_actor uuid,expected_issuer text,expected_subject uuid,expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,
 review_epoch uuid,original_operation uuid,original_epoch uuid,original_reversal uuid,review_reason text
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $retire$
DECLARE existing jsonb;receipt jsonb;digest text;claimed uuid;BEGIN
 IF review_reason IS NULL OR char_length(review_reason) NOT BETWEEN 1 AND 1000 OR review_reason<>btrim(review_reason) OR review_reason~'[[:cntrl:]]' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='RETURN_REVERSAL_REVIEW_REQUIRED';END IF;
 PERFORM crest_commands.lock_financial_retirement_authority($1,$2,$3,$4,$5,$6,$7,$8,$9);
 existing:=crest_commands.lookup_fictional_owner_capital_return_reversal($1,$2,$3,$4,$5,$6,$7,$8,$11,$10,$12);
 IF existing->>'state'<>'absent' THEN RETURN existing;END IF;
 receipt:=jsonb_build_object('schemaVersion',1,'businessId',requested_business,'operationId',original_operation,'reversalId',original_reversal,'originalEpoch',original_epoch,'reviewEpoch',review_epoch,'reason',review_reason);
 digest:=encode(sha256(convert_to((receipt||jsonb_build_object('actorId',expected_actor))::text,'UTF8')),'hex');
 INSERT INTO crest_private.operations(business_id,operation_id,actor_id,command_type,schema_version,recovery_epoch,payload_hash,created_by,origin) VALUES(requested_business,original_operation,expected_actor,'finance.owner.capital_return_reversal.retire',1,review_epoch,digest,expected_actor,'manual') ON CONFLICT(business_id,operation_id) DO NOTHING RETURNING id INTO claimed;
 IF claimed IS NULL THEN PERFORM crest_commands.lock_financial_retirement_authority($1,$2,$3,$4,$5,$6,$7,$8,$9);existing:=crest_commands.lookup_fictional_owner_capital_return_reversal($1,$2,$3,$4,$5,$6,$7,$8,$11,$10,$12);IF existing->>'state'<>'absent' THEN RETURN existing;END IF;RETURN jsonb_build_object('state','conflict','reason','operation');END IF;
 INSERT INTO crest_private.audit_events(business_id,operation_id,actor_id,created_by,entity_kind,entity_id,entity_version,action,reason,delta,origin) VALUES(requested_business,original_operation,expected_actor,expected_actor,'operations',claimed,1,'retire',review_reason,jsonb_build_object('schemaVersion',1,'before',NULL,'after',receipt),'manual');
 UPDATE crest_private.operations SET state='committed',result_schema_version=1,result=receipt WHERE business_id=requested_business AND operation_id=original_operation;
 RETURN jsonb_build_object('state','retired','receipt',receipt);
END $retire$;
REVOKE ALL ON FUNCTION crest_commands.reverse_fictional_owner_capital_return(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,date,text,jsonb,jsonb,jsonb,text,boolean),crest_commands.lookup_fictional_owner_capital_return_reversal(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid),crest_commands.retire_fictional_owner_capital_return_reversal(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,text) FROM PUBLIC;
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner,crest_finance_account_owner;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
RESET ROLE;
