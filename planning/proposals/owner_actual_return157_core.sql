-- Included by the pinned candidate generator; never apply this fragment directly.
SET LOCAL ROLE crest_schema_owner;
CREATE TABLE crest.owner_actual_capital_returns(
 id uuid PRIMARY KEY,business_id uuid NOT NULL,original_settlement_id uuid NOT NULL,channel_version_id uuid NOT NULL,
 owner_actor_id uuid NOT NULL,contribution_mapping_id uuid NOT NULL,contribution_account_id uuid NOT NULL,
 actual_on date NOT NULL CHECK(actual_on BETWEEN DATE '1900-01-01' AND DATE '9999-12-31'),cents bigint NOT NULL CHECK(cents>0),
 expected_finance_sequence bigint NOT NULL CHECK(expected_finance_sequence>=0),custody_slices jsonb NOT NULL,contribution_slices jsonb NOT NULL,
 contribution_lot_id uuid NOT NULL,custody_lot_id uuid NOT NULL,external_evidence_id uuid NOT NULL,evidence jsonb NOT NULL,
 reason text NOT NULL CHECK(char_length(reason) BETWEEN 1 AND 1000 AND reason=btrim(reason) AND reason!~'[[:cntrl:]]'),
 confirmed_received boolean NOT NULL CHECK(confirmed_received),confirmed_contribution boolean NOT NULL CHECK(confirmed_contribution),
 operation_id uuid NOT NULL,created_by uuid NOT NULL,created_at timestamptz NOT NULL DEFAULT clock_timestamp() CHECK(isfinite(created_at)),
 UNIQUE(business_id,id),UNIQUE(business_id,operation_id),UNIQUE(business_id,contribution_lot_id),UNIQUE(business_id,custody_lot_id),UNIQUE(business_id,external_evidence_id),
 FOREIGN KEY(business_id) REFERENCES crest.businesses(id),FOREIGN KEY(business_id,original_settlement_id) REFERENCES crest.owner_settlements(business_id,id),
 FOREIGN KEY(business_id,channel_version_id) REFERENCES crest.money_channel_versions(business_id,id),FOREIGN KEY(business_id,owner_actor_id) REFERENCES crest.memberships(business_id,actor_id),
 FOREIGN KEY(business_id,contribution_mapping_id) REFERENCES crest.account_mapping_versions(business_id,id),FOREIGN KEY(business_id,contribution_account_id) REFERENCES crest.accounts(business_id,id),
 FOREIGN KEY(business_id,contribution_lot_id) REFERENCES crest.owner_contribution_lots(business_id,id) DEFERRABLE INITIALLY DEFERRED,
 FOREIGN KEY(business_id,custody_lot_id) REFERENCES crest.owner_custody_lots(business_id,id) DEFERRABLE INITIALLY DEFERRED,
 FOREIGN KEY(business_id,external_evidence_id) REFERENCES crest.external_money_evidence(business_id,id),FOREIGN KEY(created_by) REFERENCES crest_private.actors(id),
 CHECK(crest_private.owner_return_reversal_slices(custody_slices)=cents AND crest_private.owner_return_reversal_slices(contribution_slices)=cents),
 CHECK(jsonb_typeof(evidence)='object' AND evidence?&ARRAY['reference','sha256'] AND evidence-ARRAY['reference','sha256']='{}'::jsonb
  AND jsonb_typeof(evidence->'reference')='string' AND char_length(evidence->>'reference') BETWEEN 1 AND 1000 AND evidence->>'reference'=btrim(evidence->>'reference') AND evidence->>'reference'!~'[[:cntrl:]]'
  AND jsonb_typeof(evidence->'sha256')='string' AND evidence->>'sha256'~'^[a-f0-9]{64}$')
);
CREATE INDEX owner_actual_return_original ON crest.owner_actual_capital_returns(business_id,original_settlement_id);
ALTER TABLE crest.owner_actual_capital_returns ENABLE ROW LEVEL SECURITY;
ALTER TABLE crest.owner_actual_capital_returns FORCE ROW LEVEL SECURITY;
CREATE POLICY actual_return_integrity_read ON crest.owner_actual_capital_returns FOR SELECT TO crest_finance_integrity_owner USING(true);
CREATE POLICY actual_return_owner_read ON crest.owner_actual_capital_returns FOR SELECT TO crest_finance_account_owner USING(business_id=nullif(current_setting('crest.business_id',true),'')::uuid);
GRANT SELECT ON crest.owner_actual_capital_returns TO crest_finance_integrity_owner,crest_finance_account_owner;
GRANT INSERT ON crest.owner_actual_capital_returns TO crest_finance_account_owner;
CREATE TRIGGER actual_returns_retained BEFORE UPDATE OR DELETE OR TRUNCATE ON crest.owner_actual_capital_returns FOR EACH STATEMENT EXECUTE FUNCTION crest_private.reject_command_history_removal();
ALTER TABLE crest.financial_events ADD COLUMN owner_actual_capital_return_id uuid;
ALTER TABLE crest.financial_events ADD FOREIGN KEY(business_id,owner_actual_capital_return_id) REFERENCES crest.owner_actual_capital_returns(business_id,id) DEFERRABLE INITIALLY DEFERRED;
ALTER TABLE crest.financial_events ADD UNIQUE(business_id,owner_actual_capital_return_id);
ALTER TABLE crest.owner_contribution_lots ADD COLUMN source_actual_return_id uuid;
ALTER TABLE crest.owner_contribution_lots ADD FOREIGN KEY(business_id,source_actual_return_id) REFERENCES crest.owner_actual_capital_returns(business_id,id) DEFERRABLE INITIALLY DEFERRED;
ALTER TABLE crest.owner_contribution_lots ADD UNIQUE(business_id,source_actual_return_id);
ALTER TABLE crest.owner_contribution_lots DROP CONSTRAINT owner_contribution_lots_check;
ALTER TABLE crest.owner_contribution_lots ADD CONSTRAINT owner_contribution_lots_check CHECK(num_nonnulls(source_funding_split_id,source_correction_id,source_actual_return_id)=1);
DO $typed$ DECLARE expression text;ids text;BEGIN
 SELECT pg_get_expr(conbin,conrelid) INTO STRICT expression FROM pg_constraint WHERE conrelid='crest.financial_events'::regclass AND conname='finance_event_typed_source';
 SELECT string_agg(quote_ident(attname),',' ORDER BY attname) INTO ids FROM pg_attribute WHERE attrelid='crest.financial_events'::regclass AND attnum>0 AND NOT attisdropped AND attname NOT IN('business_id','group_id','period_id','owner_actual_capital_return_id') AND attname LIKE '%_id';
 ALTER TABLE crest.financial_events DROP CONSTRAINT finance_event_typed_source;
 EXECUTE format('ALTER TABLE crest.financial_events ADD CONSTRAINT finance_event_typed_source CHECK((((%s) AND owner_actual_capital_return_id IS NULL) OR(owner_actual_capital_return_id IS NOT NULL AND template=''P21'' AND template_version=5 AND zero_effect_reason IS NULL AND num_nonnulls(%s)=0)) IS TRUE)',expression,ids);
 SELECT pg_get_expr(conbin,conrelid) INTO STRICT expression FROM pg_constraint WHERE conrelid='crest.financial_events'::regclass AND conname='financial_events_template_version_check';
 ALTER TABLE crest.financial_events DROP CONSTRAINT financial_events_template_version_check;
 EXECUTE format('ALTER TABLE crest.financial_events ADD CONSTRAINT financial_events_template_version_check CHECK(((%s) OR(template=''P21'' AND template_version=5 AND owner_actual_capital_return_id IS NOT NULL)) IS TRUE)',expression);
 SELECT pg_get_expr(conbin,conrelid) INTO STRICT expression FROM pg_constraint WHERE conrelid='crest.journal_lines'::regclass AND conname='finance_journal_line_typed_source';
 SELECT string_agg(quote_ident(attname),',' ORDER BY attname) INTO ids FROM pg_attribute WHERE attrelid='crest.journal_lines'::regclass AND attnum>0 AND NOT attisdropped AND attname NOT IN('business_id','entry_id','account_id','fixed_mapping_id','custody_movement_id') AND attname LIKE '%_id';
 ALTER TABLE crest.journal_lines DROP CONSTRAINT finance_journal_line_typed_source;
 EXECUTE format('ALTER TABLE crest.journal_lines ADD CONSTRAINT finance_journal_line_typed_source CHECK(((%s) OR(num_nonnulls(%s)=0 AND ((purpose=''owner_actual_return_capital'' AND fixed_mapping_id IS NOT NULL AND custody_movement_id IS NULL AND credit_cents>0 AND debit_cents=0) OR(purpose=''owner_actual_return_custody'' AND fixed_mapping_id IS NULL AND custody_movement_id IS NOT NULL AND debit_cents>0 AND credit_cents=0)))) IS TRUE)',expression,ids);
END $typed$;
DO $policies$ DECLARE relation text;BEGIN
 FOREACH relation IN ARRAY ARRAY['owner_actual_capital_returns','owner_contribution_lots','owner_custody_movements','owner_custody_lots','external_money_evidence','atomic_finance_groups','financial_events','journal_entries','journal_lines'] LOOP
  EXECUTE format('CREATE POLICY actual_return_append ON crest.%I FOR INSERT TO crest_finance_account_owner WITH CHECK(business_id=nullif(current_setting(''crest.business_id'',true),'''')::uuid AND EXISTS(SELECT FROM crest_private.operations o WHERE o.business_id=%I.business_id AND o.operation_id=nullif(current_setting(''crest.operation_id'',true),'''')::uuid AND o.actor_id=nullif(current_setting(''crest.actor_id'',true),'''')::uuid AND o.command_type=''finance.owner.actual_capital_return'' AND o.state=''pending''))',relation,relation);
 END LOOP;
END $policies$;
CREATE POLICY actual_return_operation_read ON crest_private.operations FOR SELECT TO crest_finance_account_owner USING(command_type IN('finance.owner.actual_capital_return','finance.owner.actual_capital_return.retire') AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
CREATE POLICY actual_return_operation_claim ON crest_private.operations FOR INSERT TO crest_finance_account_owner WITH CHECK(command_type IN('finance.owner.actual_capital_return','finance.owner.actual_capital_return.retire') AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND created_by=actor_id AND state='pending' AND schema_version=1 AND origin='manual' AND import_row_id IS NULL);
CREATE POLICY actual_return_operation_finish ON crest_private.operations FOR UPDATE TO crest_finance_account_owner USING(command_type IN('finance.owner.actual_capital_return','finance.owner.actual_capital_return.retire') AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND state='pending') WITH CHECK(command_type IN('finance.owner.actual_capital_return','finance.owner.actual_capital_return.retire') AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND state='committed');
CREATE POLICY actual_return_operation_integrity ON crest_private.operations FOR SELECT TO crest_finance_integrity_owner USING(command_type IN('finance.owner.actual_capital_return','finance.owner.actual_capital_return.retire'));
CREATE POLICY actual_return_audit_integrity ON crest_private.audit_events FOR SELECT TO crest_finance_integrity_owner USING(entity_kind='owner_actual_capital_returns');
CREATE POLICY actual_return_audit_original_read ON crest_private.audit_events FOR SELECT TO crest_finance_account_owner USING(entity_kind='owner_actual_capital_returns' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
CREATE POLICY actual_return_audit_append ON crest_private.audit_events FOR INSERT TO crest_finance_account_owner WITH CHECK(entity_kind='owner_actual_capital_returns' AND action IN('record','retire') AND entity_version=1 AND origin='manual' AND import_row_id IS NULL AND reason IS NOT NULL AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND created_by=actor_id);
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner,crest_finance_account_owner;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
RESET ROLE;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.owner_actual_return_selections(business uuid,domain text)
RETURNS TABLE(receipt_id uuid,original_movement_id uuid,selection_sequence bigint,offset_cents bigint,cents bigint) LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $selected$
 SELECT c.id,(item->>'originalMovementId')::uuid,n,(item->>'offsetCents')::bigint,(item->>'cents')::bigint
 FROM crest.owner_actual_capital_returns c CROSS JOIN LATERAL jsonb_array_elements(CASE domain WHEN 'custody' THEN c.custody_slices WHEN 'contribution' THEN c.contribution_slices ELSE '[]'::jsonb END) WITH ORDINALITY s(item,n)
 WHERE c.business_id=business AND business=nullif(current_setting('crest.business_id',true),'')::uuid;
$selected$;
CREATE FUNCTION crest_private.owner_actual_return_resolved_ranges(business uuid,domain text,original uuid) RETURNS int8multirange
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $ranges$
 SELECT coalesce(range_agg(r.selected),'{}'::int8multirange) FROM(
 SELECT int8range(m.offset_cents,m.offset_cents+m.cents,'[)') selected FROM crest.owner_custody_range_movements m WHERE domain='custody' AND(m.business_id,m.restoration_of_id,m.kind)=(business,original,'restore')
 UNION ALL SELECT int8range(m.offset_cents,m.offset_cents+m.cents,'[)') FROM crest.owner_contribution_movements m WHERE domain='contribution' AND(m.business_id,m.restoration_of_id,m.kind)=(business,original,'capital_return_restore')
 UNION ALL SELECT int8range(s.offset_cents,s.offset_cents+s.cents,'[)') FROM crest_private.owner_actual_return_selections(business,domain) s WHERE s.original_movement_id=original
 ) r WHERE business=nullif(current_setting('crest.business_id',true),'')::uuid;
$ranges$;
CREATE FUNCTION crest_private.verify_owner_actual_return_ranges(business uuid) RETURNS void LANGUAGE plpgsql SET search_path=pg_catalog,pg_temp SET row_security=on AS $ranges$
DECLARE domain text;BEGIN
 IF business IS NULL OR business IS DISTINCT FROM nullif(current_setting('crest.business_id',true),'')::uuid THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_ACTUAL_RETURN_SCOPE_REQUIRED';END IF;
 FOREACH domain IN ARRAY ARRAY['custody','contribution'] LOOP
  IF EXISTS(SELECT FROM crest_private.owner_actual_return_selections(business,domain) a JOIN crest_private.owner_actual_return_selections(business,domain) b ON b.original_movement_id=a.original_movement_id AND(a.receipt_id,a.selection_sequence)<(b.receipt_id,b.selection_sequence) WHERE a.offset_cents::numeric<b.offset_cents::numeric+b.cents AND b.offset_cents::numeric<a.offset_cents::numeric+a.cents)
  OR EXISTS(SELECT FROM crest_private.owner_actual_return_selections(business,domain) a JOIN crest.owner_custody_range_movements b ON domain='custody' AND(b.business_id,b.restoration_of_id,b.kind)=(business,a.original_movement_id,'restore') WHERE a.offset_cents::numeric<b.offset_cents::numeric+b.cents AND b.offset_cents::numeric<a.offset_cents::numeric+a.cents)
  OR EXISTS(SELECT FROM crest_private.owner_actual_return_selections(business,domain) a JOIN crest.owner_contribution_movements b ON domain='contribution' AND(b.business_id,b.restoration_of_id,b.kind)=(business,a.original_movement_id,'capital_return_restore') WHERE a.offset_cents::numeric<b.offset_cents::numeric+b.cents AND b.offset_cents::numeric<a.offset_cents::numeric+a.cents)
  THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_ACTUAL_RETURN_RANGE_CONFLICT';END IF;
 END LOOP;
END $ranges$;
CREATE FUNCTION crest_private.owner_actual_return_snapshot(c crest.owner_actual_capital_returns) RETURNS jsonb LANGUAGE sql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on AS $snapshot$
 SELECT jsonb_build_object('schemaVersion',1,'businessId',c.business_id,'operationId',c.operation_id,'receiptId',c.id,'originalSettlementId',c.original_settlement_id,'eventId',e.id,'actualOn',to_char(c.actual_on,'YYYY-MM-DD'),'cents',c.cents::text,'fundingElection','contribution','channelVersionId',c.channel_version_id,'contributionLotId',c.contribution_lot_id,'custodyLotId',c.custody_lot_id,'externalEvidenceId',c.external_evidence_id,'custodySlices',c.custody_slices,'contributionSlices',c.contribution_slices,'expectedFinanceSequence',c.expected_finance_sequence::text,'evidence',c.evidence,'reason',c.reason,'confirmedReceived',c.confirmed_received,'confirmedContribution',c.confirmed_contribution)
 FROM crest.financial_events e WHERE(e.business_id,e.owner_actual_capital_return_id)=(c.business_id,c.id);
$snapshot$;
CREATE FUNCTION crest_private.owner_actual_return_payload(c crest.owner_actual_capital_returns,epoch uuid) RETURNS jsonb LANGUAGE sql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on AS $payload$
 SELECT jsonb_build_object('reference',jsonb_build_object('operationId',c.operation_id,'recoveryEpoch',epoch,'receiptId',c.id,'contributionLotId',c.contribution_lot_id,'custodyLotId',c.custody_lot_id),'originalSettlementId',c.original_settlement_id,'actualOn',to_char(c.actual_on,'YYYY-MM-DD'),'expectedFinanceSequence',c.expected_finance_sequence::text,'channelId',v.channel_id,'channelVersion',v.version::text,'custodySlices',c.custody_slices,'contributionSlices',c.contribution_slices,'fundingElection','contribution','externalIdentity',jsonb_build_object('namespace',x.id_namespace,'id',x.external_id,'rawReference',x.raw_reference),'receivedCents',c.cents::text,'evidence',c.evidence,'reason',c.reason,'confirmedReceived',c.confirmed_received,'confirmedContribution',c.confirmed_contribution)
 FROM crest.money_channel_versions v JOIN crest.external_money_evidence x ON(x.business_id,x.id)=(c.business_id,c.external_evidence_id) WHERE(v.business_id,v.id)=(c.business_id,c.channel_version_id);
$payload$;
CREATE FUNCTION crest_private.verify_owner_actual_capital_return(business uuid,event uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $verify$
DECLARE c crest.owner_actual_capital_returns;s crest.owner_settlements;e crest.financial_events;original crest.financial_events;g crest.atomic_finance_groups;og crest.atomic_finance_groups;v crest.money_channel_versions;m crest.owner_custody_movements;receipt jsonb;actual_request_document jsonb;journal uuid;BEGIN
 IF business IS NULL OR business IS DISTINCT FROM nullif(current_setting('crest.business_id',true),'')::uuid THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_ACTUAL_RETURN_SCOPE_REQUIRED';END IF;
 SELECT * INTO STRICT e FROM crest.financial_events WHERE business_id=$1 AND id=$2;
 SELECT * INTO STRICT c FROM crest.owner_actual_capital_returns WHERE business_id=$1 AND id=e.owner_actual_capital_return_id;
 SELECT * INTO STRICT s FROM crest.owner_settlements WHERE business_id=$1 AND id=c.original_settlement_id;
 SELECT * INTO STRICT original FROM crest.financial_events WHERE business_id=$1 AND owner_settlement_id=s.id;
 SELECT * INTO STRICT g FROM crest.atomic_finance_groups WHERE business_id=$1 AND id=e.group_id;SELECT * INTO STRICT og FROM crest.atomic_finance_groups WHERE business_id=$1 AND id=original.group_id;
 SELECT * INTO STRICT v FROM crest.money_channel_versions WHERE business_id=$1 AND id=c.channel_version_id;
 SELECT * INTO STRICT m FROM crest.owner_custody_movements WHERE business_id=$1 AND event_id=$2;
 IF s.kind<>'capital_return' OR s.flow<>'external' OR c.actual_on<s.actual_on OR c.owner_actor_id<>s.owner_actor_id OR c.owner_actor_id<>v.owner_actor_id
 OR v.id IS DISTINCT FROM crest_private.owner_custody_receipt_channel(business,v.channel_id,c.actual_on,e.time_zone)
 OR(e.template,e.template_version,e.event_sequence,e.effective_on) IS DISTINCT FROM('P21'::text,5,1,c.actual_on) OR e.posted_at<c.created_at OR c.actual_on>(e.posted_at AT TIME ZONE e.time_zone)::date
 OR(original.effective_on,og.commit_sequence,original.event_sequence)>=(e.effective_on,g.commit_sequence,e.event_sequence)
 OR(g.operation_id,g.created_by,g.commit_sequence) IS DISTINCT FROM(c.operation_id,c.created_by,c.expected_finance_sequence+1)
 OR c.contribution_mapping_id IS DISTINCT FROM crest_private.owner_funding_mapping(business,'owner_contribution',c.actual_on)
 OR NOT EXISTS(SELECT FROM crest.account_mapping_versions a WHERE(a.business_id,a.id,a.account_id)=(business,c.contribution_mapping_id,c.contribution_account_id))
 OR(m.channel_id,m.channel_version_id,m.account_id,m.owner_actor_id,m.direction,m.cause,m.flow,m.cents,m.evidence_id) IS DISTINCT FROM(v.channel_id,v.id,v.account_id,c.owner_actor_id,'increase'::text,'contribution'::text,'external'::text,c.cents,c.external_evidence_id)
 OR NOT EXISTS(SELECT FROM crest.external_money_evidence x WHERE(x.business_id,x.id,x.provider_namespace,x.external_account_id,x.confirmed_on,x.signed_cents,x.currency)=(business,c.external_evidence_id,v.provider_namespace,v.account_id,c.actual_on,c.cents,'USD'))
 OR NOT EXISTS(SELECT FROM crest.owner_contribution_lots l WHERE(l.business_id,l.id,l.event_id,l.owner_actor_id,l.account_id,l.cents,l.source_actual_return_id)=(business,c.contribution_lot_id,e.id,c.owner_actor_id,c.contribution_account_id,c.cents,c.id) AND l.source_funding_split_id IS NULL AND l.source_correction_id IS NULL)
 OR NOT EXISTS(SELECT FROM crest.owner_custody_lots l WHERE(l.business_id,l.id,l.movement_id,l.cents)=(business,c.custody_lot_id,m.id,c.cents))
 OR(SELECT count(*) FROM crest.owner_custody_lots l WHERE(l.business_id,l.movement_id)=(business,m.id))<>1
 OR EXISTS(SELECT FROM crest.money_movements WHERE business_id=$1 AND event_id=$2)
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_ACTUAL_RETURN_SOURCE_REQUIRED';END IF;
 IF EXISTS(SELECT FROM crest_private.owner_actual_return_selections(business,'custody') a LEFT JOIN crest.owner_custody_range_movements r ON(r.business_id,r.id,r.kind)=(business,a.original_movement_id,'consume') LEFT JOIN crest.financial_events oe ON(oe.business_id,oe.id,oe.owner_settlement_id)=(business,r.event_id,s.id) WHERE a.receipt_id=c.id AND(r.id IS NULL OR oe.id IS NULL OR r.owner_actor_id<>c.owner_actor_id OR a.offset_cents<r.offset_cents OR a.offset_cents::numeric+a.cents>r.offset_cents::numeric+r.cents))
 OR EXISTS(SELECT FROM crest_private.owner_actual_return_selections(business,'contribution') a LEFT JOIN crest.owner_contribution_movements r ON(r.business_id,r.id,r.kind)=(business,a.original_movement_id,'capital_return') LEFT JOIN crest.financial_events oe ON(oe.business_id,oe.id,oe.owner_settlement_id)=(business,r.event_id,s.id) WHERE a.receipt_id=c.id AND(r.id IS NULL OR oe.id IS NULL OR r.owner_actor_id<>c.owner_actor_id OR a.offset_cents<r.offset_cents OR a.offset_cents::numeric+a.cents>r.offset_cents::numeric+r.cents))
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_ACTUAL_RETURN_SELECTION_REQUIRED';END IF;
 PERFORM crest_private.verify_owner_actual_return_ranges(business);
 IF NOT EXISTS(SELECT FROM crest.accounting_periods p WHERE(p.business_id,p.id)=(business,e.period_id) AND p.time_zone=e.time_zone AND c.actual_on BETWEEN p.starts_on AND p.through_on AND e.period_generation%2=0 AND e.reopened_generation IS NOT DISTINCT FROM nullif(e.period_generation,0) AND(e.period_generation=0 OR EXISTS(SELECT FROM crest.accounting_period_locks k WHERE(k.business_id,k.period_id,k.generation,k.state)=(p.business_id,p.id,e.period_generation,'reopened')))) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_ACTUAL_RETURN_PERIOD_REQUIRED';END IF;
 SELECT id INTO STRICT journal FROM crest.journal_entries WHERE business_id=$1 AND event_id=$2;
 IF(SELECT count(*) FROM crest.journal_entries WHERE business_id=$1 AND event_id=$2)<>1 OR(SELECT count(*) FROM crest.journal_lines WHERE business_id=$1 AND entry_id=journal)<>2
 OR NOT EXISTS(SELECT FROM crest.journal_lines WHERE business_id=$1 AND entry_id=journal AND purpose='owner_actual_return_capital' AND account_id=c.contribution_account_id AND fixed_mapping_id=c.contribution_mapping_id AND credit_cents=c.cents AND debit_cents=0)
 OR NOT EXISTS(SELECT FROM crest.journal_lines WHERE business_id=$1 AND entry_id=journal AND purpose='owner_actual_return_custody' AND account_id=v.account_id AND custody_movement_id=m.id AND debit_cents=c.cents AND credit_cents=0)
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_ACTUAL_RETURN_JOURNAL_REQUIRED';END IF;
 receipt:=crest_private.owner_actual_return_snapshot(c);
 actual_request_document:=crest_private.owner_actual_return_payload(c,g.recovery_epoch);
 IF actual_request_document IS NULL OR NOT EXISTS(SELECT FROM crest_private.operations o JOIN crest_private.audit_events a ON(a.business_id,a.operation_id,a.actor_id)=(o.business_id,o.operation_id,o.actor_id) WHERE(o.business_id,o.operation_id,o.actor_id,o.command_type,o.recovery_epoch,o.state,o.schema_version,o.result_schema_version)=(business,c.operation_id,c.created_by,'finance.owner.actual_capital_return'::text,g.recovery_epoch,'committed'::text,1,1) AND o.created_by=c.created_by AND o.origin='manual' AND o.import_row_id IS NULL AND o.payload_hash=encode(sha256(convert_to(jsonb_build_array('finance.owner.actual_capital_return',1,business,c.created_by,g.recovery_epoch,actual_request_document)::text,'UTF8')),'hex') AND o.result=receipt AND(a.entity_kind,a.entity_id,a.entity_version,a.action,a.reason)=('owner_actual_capital_returns',c.id,1,'record',c.reason) AND a.created_by=c.created_by AND a.origin='manual' AND a.import_row_id IS NULL AND a.delta=jsonb_build_object('schemaVersion',1,'before',NULL,'after',receipt)) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_ACTUAL_RETURN_AUDIT_REQUIRED';END IF;
END $verify$;
CREATE FUNCTION crest_private.check_owner_actual_capital_return() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $check$
DECLARE event uuid;BEGIN
 PERFORM set_config('crest.business_id',NEW.business_id::text,true);
 PERFORM crest_private.verify_owner_actual_return_ranges(NEW.business_id);
 FOR event IN SELECT e.id FROM crest.financial_events e WHERE e.business_id=NEW.business_id AND e.owner_actual_capital_return_id IS NOT NULL LOOP PERFORM crest_private.verify_owner_actual_capital_return(NEW.business_id,event);END LOOP;
 IF TG_TABLE_NAME='owner_actual_capital_returns' AND NOT EXISTS(SELECT FROM crest.financial_events e WHERE(e.business_id,e.owner_actual_capital_return_id)=(NEW.business_id,NEW.id)) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_ACTUAL_RETURN_SOURCE_REQUIRED';END IF;RETURN NULL;
END $check$;
GRANT EXECUTE ON FUNCTION crest_private.check_owner_actual_capital_return() TO crest_schema_owner;
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
CREATE CONSTRAINT TRIGGER actual_return_complete AFTER INSERT ON crest.owner_actual_capital_returns DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION crest_private.check_owner_actual_capital_return();
CREATE CONSTRAINT TRIGGER actual_return_event_complete AFTER INSERT ON crest.financial_events DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION crest_private.check_owner_actual_capital_return();
CREATE CONSTRAINT TRIGGER actual_return_lot_complete AFTER INSERT ON crest.owner_contribution_lots DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION crest_private.check_owner_actual_capital_return();
CREATE CONSTRAINT TRIGGER actual_return_custody_lot_complete AFTER INSERT ON crest.owner_custody_lots DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION crest_private.check_owner_actual_capital_return();
CREATE CONSTRAINT TRIGGER actual_return_reversal_cross_check AFTER INSERT ON crest.owner_capital_return_reversals DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION crest_private.check_owner_actual_capital_return();
RESET ROLE;
