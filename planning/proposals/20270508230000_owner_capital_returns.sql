-- HELD ACCOUNTING26.3a: return explicitly selected available contributed capital.
-- P21 v2 denotes the typed return of a contribution (Dr3100), separate from P22
-- distribution (Dr3200) and P31 repayment (Dr2350). This implements the existing
-- capital-return rule, not a tax election. No new cash or contribution is created.
-- Conversion/restoration writers remain closed until they share this exact capacity.
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
ALTER TABLE crest.owner_settlements ADD COLUMN kind text NOT NULL DEFAULT 'reimbursement' CHECK(kind IN('reimbursement','capital_return'));
ALTER TABLE crest.owner_settlements ADD COLUMN contribution_slices jsonb;
ALTER TABLE crest.owner_settlements ADD CHECK((kind='reimbursement' AND contribution_slices IS NULL) OR(kind='capital_return' AND contribution_slices IS NOT NULL AND obligation_slices='[]'::jsonb));
CREATE TABLE crest.owner_contribution_consumptions(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),business_id uuid NOT NULL,settlement_id uuid NOT NULL,contribution_lot_id uuid NOT NULL,
 offset_cents bigint NOT NULL CHECK(offset_cents>=0),cents bigint NOT NULL CHECK(cents>0),recorded_at timestamptz NOT NULL DEFAULT clock_timestamp() CHECK(isfinite(recorded_at)),
 UNIQUE(business_id,id),CHECK(offset_cents::numeric+cents::numeric<=9223372036854775807),FOREIGN KEY(business_id,settlement_id) REFERENCES crest.owner_settlements(business_id,id),FOREIGN KEY(business_id,contribution_lot_id) REFERENCES crest.owner_contribution_lots(business_id,id));
CREATE INDEX owner_contribution_ranges ON crest.owner_contribution_consumptions(business_id,contribution_lot_id,offset_cents);
ALTER TABLE crest.owner_contribution_consumptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE crest.owner_contribution_consumptions FORCE ROW LEVEL SECURITY;
GRANT SELECT ON crest.owner_contribution_consumptions TO crest_finance_integrity_owner;
CREATE POLICY capital_integrity_read ON crest.owner_contribution_consumptions FOR SELECT TO crest_finance_integrity_owner USING(true);
GRANT SELECT,INSERT ON crest.owner_contribution_consumptions TO crest_finance_account_owner;
CREATE POLICY capital_owner_read ON crest.owner_contribution_consumptions FOR SELECT TO crest_finance_account_owner USING(business_id=nullif(current_setting('crest.business_id',true),'')::uuid);
CREATE TRIGGER contribution_consumptions_retained BEFORE UPDATE OR DELETE OR TRUNCATE ON crest.owner_contribution_consumptions FOR EACH STATEMENT EXECUTE FUNCTION crest_private.reject_command_history_removal();
DO $typed$ DECLARE expression text;ids text;item record;BEGIN
 -- All old cause branches stay exact; only the new named capital-return branch is added.
 IF NOT EXISTS(SELECT FROM pg_constraint WHERE conrelid='crest.owner_custody_movements'::regclass AND contype='c' AND pg_get_expr(conbin,conrelid) LIKE '%owner_reimbursement%') THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='CAPITAL_CUSTODY_BASELINE_REQUIRED';END IF;
 FOR item IN SELECT conname,pg_get_expr(conbin,conrelid) AS expression FROM pg_constraint WHERE conrelid='crest.owner_custody_movements'::regclass AND contype='c' AND pg_get_expr(conbin,conrelid) LIKE '%cause%' LOOP
 EXECUTE format('ALTER TABLE crest.owner_custody_movements DROP CONSTRAINT %I',item.conname);
 EXECUTE format('ALTER TABLE crest.owner_custody_movements ADD CONSTRAINT %I CHECK(((%s) OR(cause=''capital_return'' AND direction=''decrease'' AND flow IN(''external'',''noncash_designation'') AND opening_component_id IS NULL)) IS TRUE)',item.conname,item.expression);
 END LOOP;
 SELECT pg_get_expr(conbin,conrelid) INTO expression FROM pg_constraint WHERE conrelid='crest.financial_events'::regclass AND conname='finance_event_typed_source';
 IF expression IS NULL OR strpos(expression,'owner_settlement_id')=0 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='CAPITAL_EVENT_BASELINE_REQUIRED';END IF;
 SELECT string_agg(quote_ident(attname),',' ORDER BY attname) INTO ids FROM pg_attribute WHERE attrelid='crest.financial_events'::regclass AND attnum>0 AND NOT attisdropped AND attname NOT IN('business_id','group_id','period_id','owner_settlement_id') AND attname LIKE '%_id';
 ALTER TABLE crest.financial_events DROP CONSTRAINT finance_event_typed_source;
 EXECUTE format('ALTER TABLE crest.financial_events ADD CONSTRAINT finance_event_typed_source CHECK(((%s) OR(owner_settlement_id IS NOT NULL AND template=''P21'' AND template_version=2 AND zero_effect_reason IS NULL AND num_nonnulls(%s)=0)) IS TRUE)',expression,ids);
 SELECT pg_get_expr(conbin,conrelid) INTO expression FROM pg_constraint WHERE conrelid='crest.financial_events'::regclass AND conname='financial_events_template_version_check';
 IF expression IS NULL THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='CAPITAL_VERSION_BASELINE_REQUIRED';END IF;
 ALTER TABLE crest.financial_events DROP CONSTRAINT financial_events_template_version_check;
 EXECUTE format('ALTER TABLE crest.financial_events ADD CONSTRAINT financial_events_template_version_check CHECK(((%s) OR(template=''P21'' AND template_version=2 AND owner_settlement_id IS NOT NULL)) IS TRUE)',expression);
 SELECT pg_get_expr(conbin,conrelid) INTO expression FROM pg_constraint WHERE conrelid='crest.journal_lines'::regclass AND conname='finance_journal_line_typed_source';
 IF expression IS NULL OR strpos(expression,'owner_repayment_custody')=0 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='CAPITAL_JOURNAL_BASELINE_REQUIRED';END IF;
 SELECT string_agg(quote_ident(attname),',' ORDER BY attname) INTO ids FROM pg_attribute WHERE attrelid='crest.journal_lines'::regclass AND attnum>0 AND NOT attisdropped AND attname NOT IN('business_id','entry_id','account_id','fixed_mapping_id','custody_movement_id') AND attname LIKE '%_id';
 ALTER TABLE crest.journal_lines DROP CONSTRAINT finance_journal_line_typed_source;
 EXECUTE format('ALTER TABLE crest.journal_lines ADD CONSTRAINT finance_journal_line_typed_source CHECK(((%s) OR(num_nonnulls(%s)=0 AND ((purpose=''owner_capital_return'' AND fixed_mapping_id IS NOT NULL AND custody_movement_id IS NULL AND debit_cents>0 AND credit_cents=0) OR(purpose=''owner_capital_return_custody'' AND fixed_mapping_id IS NULL AND custody_movement_id IS NOT NULL AND debit_cents=0 AND credit_cents>0)))) IS TRUE)',expression,ids);
END $typed$;
DO $policies$ DECLARE relation text;BEGIN
 FOREACH relation IN ARRAY ARRAY['owner_settlements','owner_contribution_consumptions','owner_custody_movements','owner_custody_consumptions','financial_events','atomic_finance_groups','journal_entries','journal_lines','external_money_evidence'] LOOP
 EXECUTE format('CREATE POLICY capital_return_append ON crest.%I FOR INSERT TO crest_finance_account_owner WITH CHECK(business_id=nullif(current_setting(''crest.business_id'',true),'''')::uuid AND EXISTS(SELECT FROM crest_private.operations o WHERE o.business_id=%I.business_id AND o.operation_id=nullif(current_setting(''crest.operation_id'',true),'''')::uuid AND o.actor_id=nullif(current_setting(''crest.actor_id'',true),'''')::uuid AND o.command_type=''finance.owner.capital_return'' AND o.state=''pending''))',relation,relation);
 END LOOP;
END $policies$;
CREATE POLICY capital_operation_read ON crest_private.operations FOR SELECT TO crest_finance_account_owner USING(command_type IN('finance.owner.capital_return','finance.owner.capital_return.retire') AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
CREATE POLICY capital_operation_claim ON crest_private.operations FOR INSERT TO crest_finance_account_owner WITH CHECK(command_type IN('finance.owner.capital_return','finance.owner.capital_return.retire') AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND created_by=actor_id AND state='pending' AND schema_version=1 AND origin='manual' AND import_row_id IS NULL);
CREATE POLICY capital_operation_finish ON crest_private.operations FOR UPDATE TO crest_finance_account_owner USING(command_type IN('finance.owner.capital_return','finance.owner.capital_return.retire') AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND state='pending') WITH CHECK(command_type IN('finance.owner.capital_return','finance.owner.capital_return.retire') AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND state='committed');
CREATE POLICY capital_operation_integrity ON crest_private.operations FOR SELECT TO crest_finance_integrity_owner USING(command_type IN('finance.owner.capital_return','finance.owner.capital_return.retire'));
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
DO $slices$ DECLARE definition text;needle text:='key NOT IN(''lotId'',''obligationId'')';BEGIN
 SELECT pg_get_functiondef(p.oid) INTO definition FROM pg_proc p WHERE p.oid='crest_private.owner_repayment_slices(jsonb,text)'::regprocedure AND p.proowner='crest_finance_integrity_owner'::regrole;
 IF definition IS NULL OR strpos(definition,needle)=0 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='CAPITAL_SELECTION_BASELINE_REQUIRED';END IF;
 EXECUTE replace(definition,needle,'key NOT IN(''lotId'',''obligationId'',''contributionLotId'')');
END $slices$;
CREATE FUNCTION crest_private.owner_capital_return_snapshot(s crest.owner_settlements) RETURNS jsonb LANGUAGE sql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on AS $snapshot$
 SELECT jsonb_build_object('schemaVersion',2,'kind','capital_return','businessId',s.business_id,'settlementId',s.id,'eventId',e.id,'channelVersionId',s.channel_version_id,'ownerId',s.owner_actor_id,'mappingId',s.mapping_id,'accountId',s.account_id,'actualOn',to_char(s.actual_on,'YYYY-MM-DD'),'cents',s.cents::text,'flow',s.flow,'evidence',s.evidence,'reason',s.reason,'externalEvidenceId',s.external_evidence_id,'custody',jsonb_build_object('movementId',m.id,'selectedSlices',s.custody_slices),'contributions',s.contribution_slices)
 FROM crest.financial_events e JOIN crest.owner_custody_movements m ON(m.business_id,m.event_id)=(e.business_id,e.id) WHERE(e.business_id,e.owner_settlement_id)=(s.business_id,s.id);
$snapshot$;
CREATE FUNCTION crest_private.verify_owner_capital_return(business uuid,event uuid) RETURNS void LANGUAGE plpgsql SET search_path=pg_catalog,pg_temp SET row_security=on AS $verify$
DECLARE s crest.owner_settlements;e crest.financial_events;v crest.money_channel_versions;m crest.owner_custody_movements;g crest.atomic_finance_groups;receipt jsonb;journal uuid;identity jsonb:=NULL;BEGIN
 SELECT * INTO STRICT e FROM crest.financial_events WHERE business_id=$1 AND id=$2;SELECT * INTO STRICT s FROM crest.owner_settlements WHERE business_id=$1 AND id=e.owner_settlement_id;
 SELECT * INTO STRICT v FROM crest.money_channel_versions WHERE business_id=$1 AND id=s.channel_version_id;SELECT * INTO STRICT m FROM crest.owner_custody_movements WHERE business_id=$1 AND event_id=$2;SELECT * INTO STRICT g FROM crest.atomic_finance_groups WHERE business_id=$1 AND id=e.group_id;
 IF s.flow='external' THEN SELECT jsonb_build_object('namespace',x.id_namespace,'id',x.external_id,'rawReference',x.raw_reference) INTO identity FROM crest.external_money_evidence x WHERE(x.business_id,x.id,x.provider_namespace,x.external_account_id,x.confirmed_on,x.signed_cents,x.currency)=(s.business_id,s.external_evidence_id,v.provider_namespace,v.account_id,s.actual_on,-s.cents,'USD');IF identity IS NULL THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_REPAYMENT_EVIDENCE_REQUIRED';END IF;END IF;
 IF s.kind<>'capital_return' OR crest_private.owner_repayment_slices(s.custody_slices,'lotId')<>s.cents OR crest_private.owner_repayment_slices(s.contribution_slices,'contributionLotId')<>s.cents
 OR (e.template,e.template_version,e.event_sequence,e.effective_on) IS DISTINCT FROM('P21'::text,2,1,s.actual_on) OR e.posted_at<s.created_at OR s.actual_on>(e.posted_at AT TIME ZONE e.time_zone)::date
 OR (g.operation_id,g.created_by) IS DISTINCT FROM(s.operation_id,s.created_by)
 OR v.id IS DISTINCT FROM crest_private.owner_custody_receipt_channel(business,v.channel_id,s.actual_on,e.time_zone) OR s.owner_actor_id IS DISTINCT FROM v.owner_actor_id
 OR s.mapping_id IS DISTINCT FROM crest_private.owner_funding_mapping(business,'owner_contribution',s.actual_on)
 OR NOT EXISTS(SELECT FROM crest.account_mapping_versions a WHERE(a.business_id,a.id,a.account_id)=(business,s.mapping_id,s.account_id))
 OR (m.channel_id,m.channel_version_id,m.account_id,m.owner_actor_id,m.direction,m.cause,m.flow,m.cents,m.evidence_id) IS DISTINCT FROM(v.channel_id,v.id,v.account_id,v.owner_actor_id,'decrease'::text,'capital_return'::text,s.flow,s.cents,s.external_evidence_id)
 OR EXISTS(SELECT FROM crest.money_movements WHERE business_id=$1 AND event_id=$2)
 OR (SELECT count(*) FROM crest.owner_custody_consumptions x WHERE(x.business_id,x.movement_id)=(business,m.id))<>jsonb_array_length(s.custody_slices)
 OR EXISTS(SELECT FROM jsonb_array_elements(s.custody_slices) item WHERE NOT EXISTS(SELECT FROM crest.owner_custody_consumptions x WHERE(x.business_id,x.movement_id,x.lot_id::text,x.offset_cents::text,x.cents::text)=(business,m.id,item->>'lotId',item->>'offsetCents',item->>'cents')))
 OR (SELECT count(*) FROM crest.owner_contribution_consumptions x WHERE(x.business_id,x.settlement_id)=(business,s.id))<>jsonb_array_length(s.contribution_slices)
 OR EXISTS(SELECT FROM jsonb_array_elements(s.contribution_slices) item WHERE NOT EXISTS(SELECT FROM crest.owner_contribution_consumptions x WHERE(x.business_id,x.settlement_id,x.contribution_lot_id::text,x.offset_cents::text,x.cents::text)=(business,s.id,item->>'contributionLotId',item->>'offsetCents',item->>'cents')))
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_REPAYMENT_SOURCE_REQUIRED';END IF;
 IF EXISTS(SELECT FROM crest.owner_contribution_consumptions x JOIN crest.owner_contribution_lots origin ON(origin.business_id,origin.id)=(x.business_id,x.contribution_lot_id) JOIN crest.financial_events oe ON(oe.business_id,oe.id)=(origin.business_id,origin.event_id) JOIN crest.atomic_finance_groups og ON(og.business_id,og.id)=(oe.business_id,oe.group_id)
 WHERE(x.business_id,x.settlement_id)=(business,s.id) AND(origin.owner_actor_id<>s.owner_actor_id OR origin.account_id<>s.account_id OR x.offset_cents::numeric+x.cents::numeric>origin.cents OR(oe.effective_on,og.commit_sequence,oe.event_sequence)>=(e.effective_on,g.commit_sequence,e.event_sequence)))
 OR EXISTS(SELECT FROM crest.owner_contribution_consumptions a JOIN crest.owner_contribution_consumptions b ON b.business_id=a.business_id AND b.contribution_lot_id=a.contribution_lot_id AND a.id<>b.id WHERE a.business_id=business AND a.offset_cents::numeric<b.offset_cents::numeric+b.cents AND b.offset_cents::numeric<a.offset_cents::numeric+a.cents)
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_AVAILABLE_CONTRIBUTION_REQUIRED';END IF;
 SELECT id INTO journal FROM crest.journal_entries WHERE business_id=$1 AND event_id=$2;
 IF (SELECT count(*) FROM crest.journal_entries WHERE business_id=$1 AND event_id=$2)<>1 OR (SELECT count(*) FROM crest.journal_lines WHERE business_id=$1 AND entry_id=journal)<>2
 OR NOT EXISTS(SELECT FROM crest.journal_lines WHERE business_id=$1 AND entry_id=journal AND purpose='owner_capital_return' AND account_id=s.account_id AND fixed_mapping_id=s.mapping_id AND debit_cents=s.cents AND credit_cents=0)
 OR NOT EXISTS(SELECT FROM crest.journal_lines WHERE business_id=$1 AND entry_id=journal AND purpose='owner_capital_return_custody' AND account_id=v.account_id AND custody_movement_id=m.id AND credit_cents=s.cents AND debit_cents=0)
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_REPAYMENT_JOURNAL_REQUIRED';END IF;
 receipt:=crest_private.owner_capital_return_snapshot(s);
 IF NOT EXISTS(SELECT FROM crest_private.operations o JOIN crest_private.audit_events a ON(a.business_id,a.operation_id,a.actor_id)=(o.business_id,o.operation_id,o.actor_id) JOIN crest.accounting_periods p ON(p.business_id,p.id)=(e.business_id,e.period_id)
 WHERE(o.business_id,o.operation_id,o.actor_id,o.command_type,o.state,o.recovery_epoch)=(business,s.operation_id,s.created_by,'finance.owner.capital_return','committed',g.recovery_epoch)
 AND o.result=receipt AND o.payload_hash=encode(sha256(convert_to(jsonb_build_array('finance.owner.capital_return',1,business,s.created_by,g.recovery_epoch,s.id,v.channel_id,v.version,s.actual_on,s.flow,s.custody_slices,s.contribution_slices,s.evidence,s.reason,identity)::text,'UTF8')),'hex')
 AND(a.entity_kind,a.entity_id,a.entity_version,a.action,a.reason)=('owner_settlements',s.id,1,'record',s.reason) AND a.delta=jsonb_build_object('schemaVersion',1,'before',NULL,'after',receipt)
 AND p.time_zone=e.time_zone AND e.effective_on BETWEEN p.starts_on AND p.through_on AND e.period_generation=coalesce((SELECT max(generation) FROM crest.accounting_period_locks WHERE business_id=business AND period_id=p.id),0))
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_REPAYMENT_AUDIT_REQUIRED';END IF;
END $verify$;

REVOKE ALL ON FUNCTION crest_private.owner_capital_return_snapshot(crest.owner_settlements),crest_private.verify_owner_capital_return(uuid,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.owner_capital_return_snapshot(crest.owner_settlements) TO crest_finance_account_owner;
ALTER FUNCTION crest_private.verify_owner_repayment(uuid,uuid) RENAME TO verify_owner_reimbursement_only;
CREATE FUNCTION crest_private.verify_owner_repayment(business uuid,event uuid) RETURNS void LANGUAGE plpgsql SET search_path=pg_catalog,pg_temp SET row_security=on AS $dispatch$
BEGIN IF EXISTS(SELECT FROM crest.financial_events e JOIN crest.owner_settlements s ON(s.business_id,s.id)=(e.business_id,e.owner_settlement_id) WHERE(e.business_id,e.id,s.kind)=($1,$2,'capital_return')) THEN PERFORM crest_private.verify_owner_capital_return($1,$2);ELSE PERFORM crest_private.verify_owner_reimbursement_only($1,$2);END IF;END $dispatch$;
REVOKE ALL ON FUNCTION crest_private.verify_owner_repayment(uuid,uuid) FROM PUBLIC;
DO $sources$ DECLARE definition text;needle text:='FOR receipt_event IN SELECT m.event_id FROM crest.owner_custody_movements m WHERE m.business_id=business AND m.cause=''owner_reimbursement'' LOOP PERFORM crest_private.verify_owner_repayment(business,receipt_event);END LOOP;';BEGIN
 SELECT pg_get_functiondef(p.oid) INTO definition FROM pg_proc p WHERE p.oid='crest_private.verify_owner_custody_sources(uuid)'::regprocedure AND p.proowner='crest_finance_integrity_owner'::regrole;
 IF definition IS NULL OR strpos(definition,needle)=0 OR strpos(definition,'m.cause NOT IN(''opening'',''receipt'',''cost'',''owner_reimbursement'')')=0 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='CAPITAL_SOURCE_BASELINE_REQUIRED';END IF;
 definition:=replace(definition,'m.cause NOT IN(''opening'',''receipt'',''cost'',''owner_reimbursement'')','m.cause NOT IN(''opening'',''receipt'',''cost'',''owner_reimbursement'',''capital_return'')');
 EXECUTE replace(definition,needle,needle||'
 FOR receipt_event IN SELECT m.event_id FROM crest.owner_custody_movements m WHERE m.business_id=business AND m.cause=''capital_return'' LOOP PERFORM crest_private.verify_owner_capital_return(business,receipt_event);END LOOP;');
END $sources$;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
SET LOCAL ROLE crest_schema_owner;
CREATE CONSTRAINT TRIGGER contribution_consumption_complete AFTER INSERT ON crest.owner_contribution_consumptions DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION crest_private.check_owner_repayment_row();
RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.return_fictional_owner_capital(
 credential_hash bytea,expected_session uuid,expected_actor uuid,expected_issuer text,expected_subject uuid,expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,
 expected_epoch uuid,requested_operation uuid,requested_settlement uuid,requested_channel uuid,expected_channel_version bigint,actual_on date,flow text,custody_slices jsonb,contribution_slices jsonb,evidence jsonb,reason text,external_identity jsonb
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
 gross:=crest_private.owner_repayment_slices(custody_slices,'lotId');IF gross<>crest_private.owner_repayment_slices(contribution_slices,'contributionLotId') THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_REPAYMENT_EXACT_FUNDING_REQUIRED';END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);auth:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 PERFORM set_config('crest.business_id',requested_business::text,true),set_config('crest.actor_id',expected_actor::text,true),set_config('crest.operation_id',requested_operation::text,true);
 digest:=encode(sha256(convert_to(jsonb_build_array('finance.owner.capital_return',1,requested_business,expected_actor,expected_epoch,requested_settlement,requested_channel,expected_channel_version,actual_on,flow,custody_slices,contribution_slices,evidence,reason,external_identity)::text,'UTF8')),'hex');
 INSERT INTO crest_private.operations(business_id,operation_id,actor_id,command_type,schema_version,recovery_epoch,payload_hash,created_by,origin) VALUES(requested_business,requested_operation,expected_actor,'finance.owner.capital_return',1,expected_epoch,digest,expected_actor,'manual') ON CONFLICT(business_id,operation_id) DO NOTHING RETURNING id INTO claimed;
 IF claimed IS NULL THEN SELECT o.* INTO saved FROM crest_private.operations o WHERE o.business_id=requested_business AND o.operation_id=requested_operation AND o.actor_id=expected_actor AND o.command_type='finance.owner.capital_return' AND o.state='committed';IF NOT FOUND OR(saved.payload_hash,saved.recovery_epoch) IS DISTINCT FROM(digest,expected_epoch) THEN RETURN jsonb_build_object('state','conflict','reason','operation');END IF;PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);RETURN jsonb_build_object('state','committed','receipt',saved.result);END IF;
 PERFORM id FROM crest_private.finance_controls WHERE business_id=requested_business FOR UPDATE;IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='FINANCE_ACCOUNT_SETUP_REQUIRED';END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 SELECT * INTO v FROM crest.money_channel_versions WHERE business_id=requested_business AND id=crest_private.owner_custody_receipt_channel(requested_business,requested_channel,actual_on,auth->>'timezone');
 IF v.id IS NULL OR v.version<>expected_channel_version OR actual_on>(clock_timestamp() AT TIME ZONE(auth->>'timezone'))::date THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_REPAYMENT_CHANNEL_REQUIRED';END IF;
 SELECT * INTO STRICT mapping FROM crest.account_mapping_versions WHERE business_id=requested_business AND id=crest_private.owner_funding_mapping(requested_business,'owner_contribution',actual_on);
 SELECT * INTO STRICT period FROM crest_private.require_open_accounting_period(requested_business,actual_on,auth->>'timezone');
 IF flow='external' THEN INSERT INTO crest.external_money_evidence(business_id,provider_namespace,external_account_id,id_namespace,external_id,raw_reference,normalization_rule,confirmed_on,signed_cents,currency) VALUES(requested_business,v.provider_namespace,v.account_id,external_identity->>'namespace',external_identity->>'id',external_identity->>'rawReference','exact_case_v1',actual_on,-gross,'USD') RETURNING id INTO external_id;END IF;
 INSERT INTO crest.owner_settlements(id,business_id,channel_version_id,owner_actor_id,mapping_id,account_id,actual_on,cents,flow,evidence,reason,custody_slices,obligation_slices,kind,contribution_slices,external_evidence_id,operation_id,created_by) VALUES(requested_settlement,requested_business,v.id,v.owner_actor_id,mapping.id,mapping.account_id,actual_on,gross,flow,evidence,reason,custody_slices,'[]'::jsonb,'capital_return',contribution_slices,external_id,requested_operation,expected_actor) RETURNING * INTO s;
 INSERT INTO crest.atomic_finance_groups(business_id,commit_sequence,recovery_epoch,created_by,operation_id) SELECT requested_business,coalesce(max(commit_sequence),0)+1,expected_epoch,expected_actor,requested_operation FROM crest.atomic_finance_groups WHERE business_id=requested_business RETURNING id INTO group_id;
 INSERT INTO crest.financial_events(business_id,group_id,event_sequence,owner_settlement_id,period_id,period_generation,effective_on,time_zone,template,template_version) VALUES(requested_business,group_id,1,s.id,period.period_id,period.generation,actual_on,auth->>'timezone','P21',2) RETURNING id INTO event_id;
 INSERT INTO crest.owner_custody_movements(business_id,event_id,channel_id,channel_version_id,account_id,owner_actor_id,direction,cause,flow,cents,evidence_id) VALUES(requested_business,event_id,v.channel_id,v.id,v.account_id,v.owner_actor_id,'decrease','capital_return',flow,gross,external_id) RETURNING id INTO movement;
 INSERT INTO crest.owner_custody_consumptions(business_id,movement_id,lot_id,offset_cents,cents) SELECT requested_business,movement,(item->>'lotId')::uuid,(item->>'offsetCents')::bigint,(item->>'cents')::bigint FROM jsonb_array_elements(custody_slices) item;
 INSERT INTO crest.owner_contribution_consumptions(business_id,settlement_id,contribution_lot_id,offset_cents,cents) SELECT requested_business,s.id,(item->>'contributionLotId')::uuid,(item->>'offsetCents')::bigint,(item->>'cents')::bigint FROM jsonb_array_elements(contribution_slices) item;
 INSERT INTO crest.journal_entries(business_id,event_id,entry_sequence) VALUES(requested_business,event_id,1) RETURNING id INTO journal;
 INSERT INTO crest.journal_lines(business_id,entry_id,account_id,fixed_mapping_id,purpose,debit_cents,credit_cents) VALUES(requested_business,journal,mapping.account_id,mapping.id,'owner_capital_return',gross,0);
 INSERT INTO crest.journal_lines(business_id,entry_id,account_id,custody_movement_id,purpose,debit_cents,credit_cents) VALUES(requested_business,journal,v.account_id,movement,'owner_capital_return_custody',0,gross);
 receipt:=crest_private.owner_capital_return_snapshot(s);
 INSERT INTO crest_private.audit_events(business_id,operation_id,actor_id,created_by,entity_kind,entity_id,entity_version,action,reason,delta,origin) VALUES(requested_business,requested_operation,expected_actor,expected_actor,'owner_settlements',s.id,1,'record',reason,jsonb_build_object('schemaVersion',1,'before',NULL,'after',receipt),'manual');
 UPDATE crest_private.operations SET state='committed',result_schema_version=2,result=receipt WHERE business_id=requested_business AND operation_id=requested_operation;
 RETURN jsonb_build_object('state','committed','receipt',receipt);
END $post$;
CREATE FUNCTION crest_commands.lookup_fictional_owner_capital_return(
 credential_hash bytea,expected_session uuid,expected_actor uuid,expected_issuer text,expected_subject uuid,expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,
 original_epoch uuid,original_operation uuid,original_settlement uuid
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $lookup$
DECLARE saved record;s crest.owner_settlements;retained jsonb;BEGIN
 IF original_epoch IS NULL OR original_operation IS NULL OR original_settlement IS NULL THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_REPAYMENT_REVIEW_REQUIRED';END IF;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 PERFORM set_config('crest.business_id',requested_business::text,true),set_config('crest.actor_id',expected_actor::text,true),set_config('crest.operation_id',original_operation::text,true);
 SELECT * INTO saved FROM crest_private.operations WHERE business_id=requested_business AND operation_id=original_operation AND actor_id=expected_actor AND command_type IN('finance.owner.capital_return','finance.owner.capital_return.retire') AND state='committed';
 IF NOT FOUND THEN RETURN jsonb_build_object('state','absent');END IF;
 IF saved.command_type='finance.owner.capital_return.retire' THEN
 IF(saved.result->>'originalEpoch',saved.result->>'settlementId') IS DISTINCT FROM(original_epoch::text,original_settlement::text) THEN RETURN jsonb_build_object('state','conflict','reason','operation');END IF;
 SELECT a.delta INTO retained FROM crest_private.audit_events a WHERE(a.business_id,a.operation_id,a.actor_id,a.entity_kind,a.entity_id,a.action,a.reason)=(requested_business,original_operation,expected_actor,'operations',saved.id,'retire',saved.result->>'reason');
 IF saved.result->>'reviewEpoch' IS DISTINCT FROM saved.recovery_epoch::text OR saved.payload_hash IS DISTINCT FROM encode(sha256(convert_to((saved.result||jsonb_build_object('actorId',expected_actor))::text,'UTF8')),'hex') OR retained IS DISTINCT FROM jsonb_build_object('schemaVersion',1,'before',NULL,'after',saved.result) OR EXISTS(SELECT FROM crest.owner_settlements WHERE business_id=requested_business AND operation_id=original_operation)
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_REPAYMENT_RETIREMENT_REQUIRED';END IF;
 RETURN jsonb_build_object('state','retired','receipt',saved.result);END IF;
 SELECT * INTO s FROM crest.owner_settlements WHERE business_id=requested_business AND operation_id=original_operation;
 IF (saved.recovery_epoch,s.id) IS DISTINCT FROM(original_epoch,original_settlement) THEN RETURN jsonb_build_object('state','conflict','reason','operation');END IF;
 IF saved.result IS DISTINCT FROM crest_private.owner_capital_return_snapshot(s) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_REPAYMENT_SOURCE_REQUIRED';END IF;
 RETURN jsonb_build_object('state','committed','receipt',saved.result);
END $lookup$;
CREATE FUNCTION crest_commands.retire_fictional_owner_capital_return(
 credential_hash bytea,expected_session uuid,expected_actor uuid,expected_issuer text,expected_subject uuid,expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,
 review_epoch uuid,original_operation uuid,original_epoch uuid,original_settlement uuid,review_reason text
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $retire$
DECLARE existing jsonb;receipt jsonb;digest text;claimed uuid;BEGIN
 IF review_reason IS NULL OR char_length(review_reason) NOT BETWEEN 1 AND 1000 OR review_reason<>btrim(review_reason) OR review_reason~'[[:cntrl:]]' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_REPAYMENT_REVIEW_REQUIRED';END IF;
 PERFORM crest_commands.lock_financial_retirement_authority($1,$2,$3,$4,$5,$6,$7,$8,$9);
 existing:=crest_commands.lookup_fictional_owner_capital_return($1,$2,$3,$4,$5,$6,$7,$8,$11,$10,$12);
 IF existing->>'state'<>'absent' THEN RETURN existing;END IF;
 receipt:=jsonb_build_object('schemaVersion',1,'businessId',requested_business,'operationId',original_operation,'settlementId',original_settlement,'originalEpoch',original_epoch,'reviewEpoch',review_epoch,'reason',review_reason);
 digest:=encode(sha256(convert_to((receipt||jsonb_build_object('actorId',expected_actor))::text,'UTF8')),'hex');
 INSERT INTO crest_private.operations(business_id,operation_id,actor_id,command_type,schema_version,recovery_epoch,payload_hash,created_by,origin) VALUES(requested_business,original_operation,expected_actor,'finance.owner.capital_return.retire',1,review_epoch,digest,expected_actor,'manual') ON CONFLICT(business_id,operation_id) DO NOTHING RETURNING id INTO claimed;
 IF claimed IS NULL THEN PERFORM crest_commands.lock_financial_retirement_authority($1,$2,$3,$4,$5,$6,$7,$8,$9);existing:=crest_commands.lookup_fictional_owner_capital_return($1,$2,$3,$4,$5,$6,$7,$8,$11,$10,$12);IF existing->>'state'<>'absent' THEN RETURN existing;END IF;RETURN jsonb_build_object('state','conflict','reason','operation');END IF;
 INSERT INTO crest_private.audit_events(business_id,operation_id,actor_id,created_by,entity_kind,entity_id,entity_version,action,reason,delta,origin) VALUES(requested_business,original_operation,expected_actor,expected_actor,'operations',claimed,1,'retire',review_reason,jsonb_build_object('schemaVersion',1,'before',NULL,'after',receipt),'manual');
 UPDATE crest_private.operations SET state='committed',result_schema_version=1,result=receipt WHERE business_id=requested_business AND operation_id=original_operation;
 RETURN jsonb_build_object('state','retired','receipt',receipt);
END $retire$;
REVOKE ALL ON FUNCTION crest_commands.return_fictional_owner_capital(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,bigint,date,text,jsonb,jsonb,jsonb,text,jsonb),crest_commands.lookup_fictional_owner_capital_return(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid),crest_commands.retire_fictional_owner_capital_return(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,text) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
