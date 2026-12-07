-- Unregistered157 actual returned-capital source and writer candidate.
DO $baseline$ DECLARE pin jsonb;p oid;BEGIN
 FOR pin IN SELECT value FROM jsonb_array_elements('[{"signature":"crest_private.embedded_fee_line(uuid,uuid,uuid)","owner":"crest_finance_integrity_owner","sha256":"ff7e4ea8bc25be61f5db9b2e24b67c6648808f13d24f6dbeb051267e81c54257","definer":true},{"signature":"crest_private.owner_return_review(uuid,uuid,date)","owner":"crest_finance_integrity_owner","sha256":"52c3ae84abd1bcc90c55e35317ff513a5e2fa6767139eb68ca946cd4b6150f9b","definer":true},{"signature":"crest_private.verify_finance_event_posting(uuid,uuid)","owner":"crest_finance_integrity_owner","sha256":"7fb551cf6c985836c6fe29f445f169f2dc9498194591bbd7cb9d37741678b14c","definer":true},{"signature":"crest_private.verify_owner_capital_return_reversal(uuid,uuid)","owner":"crest_finance_integrity_owner","sha256":"89c81614bc342f166a9d454549cfd58dcd4c84603a5d8b10ac060528cba8d355","definer":false},{"signature":"crest_private.verify_owner_custody_sources(uuid)","owner":"crest_finance_integrity_owner","sha256":"b4c1567a1a834e35124e8c121571a23ec79e33e769f2e9d6f973546a692118b0","definer":true},{"signature":"crest_private.verify_owner_funding_row()","owner":"crest_finance_integrity_owner","sha256":"4ebb7d2b37aa3e0a78525b9fe44685111d85d2744f87b652cf1446072684d796","definer":true},{"signature":"crest_private.verify_owner_return_restoration_ranges(uuid)","owner":"crest_finance_integrity_owner","sha256":"ad6bdbb8728dc54696e6c273654c3964f9ddd1c8054f9145eb1936fc047ca065","definer":false}]'::jsonb) LOOP
  p:=to_regprocedure(pin->>'signature');IF p IS NULL OR NOT EXISTS(SELECT FROM pg_proc WHERE oid=p AND proowner=(pin->>'owner')::regrole AND prosecdef=(pin->>'definer')::boolean AND encode(sha256(convert_to(replace(prosrc,E'\r\n',E'\n'),'UTF8')),'hex')=pin->>'sha256') THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_ACTUAL_RETURN_BASELINE_REQUIRED';END IF;
 END LOOP;
 IF to_regclass('crest.owner_actual_capital_returns') IS NOT NULL OR(SELECT pg_get_expr(conbin,conrelid) FROM pg_constraint WHERE conrelid='crest.owner_contribution_lots'::regclass AND conname='owner_contribution_lots_check') IS DISTINCT FROM '(num_nonnulls(source_funding_split_id, source_correction_id) = 1)' THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_ACTUAL_RETURN_BASELINE_REQUIRED';END IF;
END $baseline$;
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

SET LOCAL ROLE crest_finance_integrity_owner;
CREATE OR REPLACE FUNCTION crest_private.verify_owner_funding_row()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'pg_temp'
 SET row_security TO 'on'
AS $function$
DECLARE correction uuid:=nullif(to_jsonb(NEW)->>'source_correction_id','')::uuid;BEGIN IF nullif(to_jsonb(NEW)->>'source_actual_return_id','') IS NOT NULL THEN PERFORM crest_private.verify_owner_actual_capital_return(NEW.business_id,NEW.event_id);RETURN NULL;END IF;

 IF TG_TABLE_NAME='owner_obligations' AND to_jsonb(NEW)->>'source_opening_component_id' IS NOT NULL THEN PERFORM crest_private.verify_owner_opening_obligations(NEW.business_id);RETURN NULL;END IF; IF correction IS NULL THEN PERFORM crest_private.verify_mixed_owner_expense(NEW.business_id,NEW.event_id);RETURN NULL;END IF;
 IF NOT EXISTS(SELECT FROM crest.owner_funding_corrections c JOIN crest.financial_events e ON(e.business_id,e.owner_funding_correction_id)=(c.business_id,c.id) WHERE(c.business_id,c.id,e.id,c.owner_actor_id)=(NEW.business_id,correction,NEW.event_id,NEW.owner_actor_id)
 AND((TG_TABLE_NAME='owner_contribution_lots' AND(c.kind,c.result_contribution_id,c.contribution_account_id,c.new_contribution_cents)=('obligation_to_contribution'::text,NEW.id,NEW.account_id,NEW.cents))
 OR(TG_TABLE_NAME='owner_obligations' AND(c.kind,c.result_obligation_id,c.payable_account_id,c.cents)=('contribution_to_obligation'::text,NEW.id,NEW.account_id,NEW.cents))))
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_FUNDING_CORRECTION_ORIGIN_REQUIRED';END IF;
 PERFORM crest_private.verify_owner_funding_correction(NEW.business_id,NEW.event_id);RETURN NULL;
END $function$
;
RESET ROLE;

SET LOCAL ROLE crest_finance_integrity_owner;
CREATE OR REPLACE FUNCTION crest_private.verify_owner_custody_sources(business uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'pg_temp'
 SET row_security TO 'on'
AS $function$
DECLARE receipt_event uuid;
BEGIN FOR receipt_event IN SELECT m.event_id FROM crest.owner_custody_movements m WHERE m.business_id=business AND m.cause='contribution' LOOP PERFORM crest_private.verify_owner_actual_capital_return(business,receipt_event);END LOOP;

 IF EXISTS(SELECT FROM crest.owner_custody_movements m WHERE m.business_id=business AND(m.cause NOT IN('opening','receipt','cost','owner_reimbursement','capital_return','capital_return_reversal','contribution') OR m.cause='receipt' AND(m.direction<>'increase' OR m.flow<>'external') OR m.cause='cost' AND(m.direction<>'decrease' OR m.flow<>'external'))) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CUSTODY_SOURCE_UNSUPPORTED';END IF;
 FOR receipt_event IN SELECT m.event_id FROM crest.owner_custody_movements m WHERE m.business_id=business AND m.cause='receipt' LOOP PERFORM crest_private.verify_owner_custody_receipt(business,receipt_event);END LOOP;
 FOR receipt_event IN SELECT m.event_id FROM crest.owner_custody_movements m WHERE m.business_id=business AND m.cause='cost' LOOP PERFORM crest_private.verify_owner_custody_same_day_expense(business,receipt_event);END LOOP;
 FOR receipt_event IN SELECT m.event_id FROM crest.owner_custody_movements m WHERE m.business_id=business AND m.cause='owner_reimbursement' LOOP PERFORM crest_private.verify_owner_repayment(business,receipt_event);END LOOP;
 FOR receipt_event IN SELECT m.event_id FROM crest.owner_custody_movements m WHERE m.business_id=business AND m.cause='capital_return' LOOP PERFORM crest_private.verify_owner_capital_return(business,receipt_event);END LOOP;
 PERFORM crest_private.verify_owner_custody_ranges(business); FOR receipt_event IN SELECT e.id FROM crest.financial_events e WHERE e.business_id=business AND e.owner_capital_return_reversal_id IS NOT NULL LOOP PERFORM crest_private.verify_owner_capital_return_reversal(business,receipt_event);END LOOP;
 IF EXISTS(SELECT FROM crest.owner_custody_movements m JOIN crest.financial_events e ON e.business_id=m.business_id AND e.id=m.event_id
  JOIN crest.money_channel_versions v ON v.business_id=m.business_id AND v.id=m.channel_version_id JOIN crest.accounts a ON a.business_id=m.business_id AND a.id=m.account_id
  LEFT JOIN crest.opening_posted_components c ON c.business_id=m.business_id AND c.id=m.opening_component_id
  LEFT JOIN crest.opening_cutovers o ON o.business_id=c.business_id AND o.id=c.cutover_id
  WHERE m.business_id=business AND m.cause='opening' AND(m.cause<>'opening' OR m.flow<>'opening' OR m.direction<>'increase' OR e.template<>'P27' OR c.id IS NULL OR c.source_kind<>'owner_custody'
   OR o.event_id IS DISTINCT FROM e.id OR c.account_id<>m.account_id OR c.debit_cents<>m.cents OR c.credit_cents<>0 OR v.channel_id<>m.channel_id OR v.account_id<>m.account_id OR v.owner_actor_id<>m.owner_actor_id
   OR m.channel_id::text IS DISTINCT FROM c.basis->'source'->'detail'->>'channelId' OR v.version::text IS DISTINCT FROM c.basis->'source'->'detail'->>'channelVersion'
   OR m.owner_actor_id::text IS DISTINCT FROM c.basis->'source'->'detail'->>'ownerId' OR c.basis->'source'->'detail'->>'scope' IS DISTINCT FROM 'business_only'
   OR NOT v.active OR v.effective_from>e.effective_on OR o.cutover_on IS DISTINCT FROM e.effective_on
   OR v.ownership_scope<>'mixed_personal' OR a.control_kind IS DISTINCT FROM 'owner_custody' OR a.account_type<>'asset' OR a.normal_side<>'debit' OR a.report_role<>'owner_custody'))
 OR EXISTS(SELECT FROM crest.owner_custody_movements m WHERE m.business_id=business AND(
  (SELECT coalesce(sum(l.cents::numeric),0) FROM crest.owner_custody_lots l WHERE l.business_id=m.business_id AND l.movement_id=m.id)<>CASE WHEN m.direction='increase' AND m.cause<>'capital_return_reversal' THEN m.cents::numeric ELSE 0 END
  OR (SELECT coalesce(sum(c.cents::numeric),0) FROM crest.owner_custody_consumptions c WHERE c.business_id=m.business_id AND c.movement_id=m.id)<>CASE WHEN m.direction='decrease' THEN m.cents::numeric ELSE 0 END
  OR (SELECT coalesce(sum(j.debit_cents::numeric-j.credit_cents::numeric),0) FROM crest.journal_lines j JOIN crest.journal_entries entry ON entry.business_id=j.business_id AND entry.id=j.entry_id
   WHERE entry.business_id=m.business_id AND entry.event_id=m.event_id AND j.account_id=m.account_id)<>CASE WHEN m.direction='increase' THEN m.cents::numeric ELSE -m.cents::numeric END))
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CUSTODY_SOURCE_CONSERVATION_REQUIRED';END IF;
 -- Every owner-custody component from an opening captured by this hook must have
 -- its exact lot; no arbitrary seed or extra negative custody is admitted.
 IF EXISTS(SELECT FROM crest.opening_posted_components c
 WHERE c.business_id=business AND c.source_kind='owner_custody' AND NOT EXISTS(SELECT FROM crest.owner_custody_movements m WHERE m.business_id=c.business_id AND m.opening_component_id=c.id))
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CUSTODY_OPENING_INVENTORY_REQUIRED';END IF;
END $function$
;
RESET ROLE;

SET LOCAL ROLE crest_finance_integrity_owner;
CREATE OR REPLACE FUNCTION crest_private.owner_return_review(business uuid, settlement uuid, actual_date date)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'pg_temp'
 SET row_security TO 'on'
AS $function$
DECLARE s crest.owner_settlements;e crest.financial_events;custody jsonb;capital jsonb;custody_count integer;capital_count integer;custody_total numeric;capital_total numeric;result jsonb;channel_label text;
BEGIN
 IF business IS DISTINCT FROM nullif(current_setting('crest.business_id',true),'')::uuid OR settlement IS NULL OR actual_date IS NULL THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_RETURN_REVIEW_SCOPE_REQUIRED';END IF;
 PERFORM crest_private.verify_owner_custody_sources(business);PERFORM crest_private.verify_owner_contribution_movements(business);PERFORM crest_private.verify_owner_obligation_capacity(business);
 SELECT * INTO s FROM crest.owner_settlements x WHERE x.business_id=business AND x.id=settlement AND x.kind='capital_return' AND x.actual_on<=actual_date;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_RETURN_REVIEW_SCOPE_REQUIRED';END IF;
 SELECT * INTO STRICT e FROM crest.financial_events x WHERE x.business_id=business AND x.owner_settlement_id=settlement;
 SELECT v.label INTO STRICT channel_label FROM crest.money_channel_versions v WHERE(v.business_id,v.id)=(business,s.channel_version_id);
 -- A restored original range is never eligible twice, even when reviewing an older date.
 WITH origins AS(
  SELECT r.* FROM crest.owner_custody_range_movements r WHERE(r.business_id,r.event_id,r.kind)=(business,e.id,'consume')
 ),available AS(
  SELECT o.id,remaining FROM origins o CROSS JOIN LATERAL unnest(int8multirange(int8range(o.offset_cents,o.offset_cents+o.cents,'[)'))-
   crest_private.owner_actual_return_resolved_ranges(business,'custody',o.id)) remaining
 )
 SELECT count(*),coalesce(sum(upper(remaining)::numeric-lower(remaining)),0),coalesce(jsonb_agg(jsonb_build_object('originalMovementId',id,'offsetCents',lower(remaining)::text,'cents',(upper(remaining)-lower(remaining))::text) ORDER BY id,lower(remaining)),'[]'::jsonb) INTO custody_count,custody_total,custody FROM available;
 WITH origins AS(
  SELECT r.* FROM crest.owner_contribution_movements r WHERE(r.business_id,r.event_id,r.kind)=(business,e.id,'capital_return')
 ),available AS(
  SELECT o.id,remaining FROM origins o CROSS JOIN LATERAL unnest(int8multirange(int8range(o.offset_cents,o.offset_cents+o.cents,'[)'))-
   crest_private.owner_actual_return_resolved_ranges(business,'contribution',o.id)) remaining
 )
 SELECT count(*),coalesce(sum(upper(remaining)::numeric-lower(remaining)),0),coalesce(jsonb_agg(jsonb_build_object('originalMovementId',id,'offsetCents',lower(remaining)::text,'cents',(upper(remaining)-lower(remaining))::text) ORDER BY id,lower(remaining)),'[]'::jsonb) INTO capital_count,capital_total,capital FROM available;
 IF custody_count>256 OR capital_count>256 OR custody_total<>capital_total OR custody_total>s.cents THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='OWNER_RETURN_REVIEW_CAPACITY_REQUIRED';END IF;
 result:=jsonb_build_object('schemaVersion',1,'businessId',business,'settlementId',settlement,'eventId',e.id,'ownerId',s.owner_actor_id,'actualOn',actual_date,'originalOn',s.actual_on,'originalCents',s.cents::text,'availableCents',custody_total::text,'flow',s.flow,'channelLabel',channel_label,'externalEvidenceId',s.external_evidence_id,'evidence',s.evidence,'reason',s.reason,'custodySlices',custody,'contributionSlices',capital,'financeSequence',(SELECT coalesce(max(g.commit_sequence),0)::text FROM crest.atomic_finance_groups g WHERE g.business_id=business),'completeBooks',false);
 IF octet_length(result::text)>1048576 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='OWNER_RETURN_REVIEW_CAPACITY_REQUIRED';END IF;RETURN result;
END $function$
;
RESET ROLE;

SET LOCAL ROLE crest_finance_integrity_owner;
CREATE OR REPLACE FUNCTION crest_private.verify_owner_return_restoration_ranges(business uuid)
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'pg_temp'
 SET row_security TO 'on'
AS $function$
BEGIN PERFORM crest_private.verify_owner_actual_return_ranges(business);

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
END $function$
;
RESET ROLE;

SET LOCAL ROLE crest_finance_integrity_owner;
CREATE OR REPLACE FUNCTION crest_private.verify_owner_capital_return_reversal(business uuid, event uuid)
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'pg_temp'
 SET row_security TO 'on'
AS $function$
DECLARE c crest.owner_capital_return_reversals;s crest.owner_settlements;e crest.financial_events;original crest.financial_events;g crest.atomic_finance_groups;og crest.atomic_finance_groups;v crest.money_channel_versions;m crest.owner_custody_movements;receipt jsonb;journal uuid;BEGIN PERFORM crest_private.verify_owner_actual_return_ranges(business);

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
END $function$
;
RESET ROLE;

SET LOCAL ROLE crest_finance_integrity_owner;
CREATE OR REPLACE FUNCTION crest_private.verify_finance_event_posting(requested_business uuid, requested_event uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'pg_temp'
 SET row_security TO 'on'
AS $function$
BEGIN IF EXISTS(SELECT FROM crest.financial_events WHERE business_id=$1 AND id=$2 AND owner_actual_capital_return_id IS NOT NULL) THEN PERFORM crest_private.verify_owner_actual_capital_return($1,$2);RETURN;END IF;
 IF EXISTS(SELECT FROM crest.financial_events WHERE business_id=$1 AND id=$2 AND owner_capital_return_reversal_id IS NOT NULL) THEN PERFORM crest_private.verify_owner_capital_return_reversal($1,$2);ELSE PERFORM crest_private.verify_finance_event_before_capital_return_reversal($1,$2);END IF;END $function$
;
RESET ROLE;

SET LOCAL ROLE crest_finance_integrity_owner;
CREATE OR REPLACE FUNCTION crest_private.embedded_fee_line(business uuid, event uuid, line uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'pg_temp'
 SET row_security TO 'on'
 SET "TimeZone" TO 'UTC'
 SET "DateStyle" TO 'ISO, YMD'
 SET extra_float_digits TO '3'
AS $function$
 SELECT jsonb_build_object('eventId',e.id,'journalLineId',l.id,'cents',l.debit_cents::text,'sourceSha256',encode(sha256(convert_to(jsonb_build_array((to_jsonb(e)-'owner_settlement_id'-'owner_funding_correction_id'-'owner_capital_return_reversal_id'-'owner_actual_capital_return_id'),to_jsonb(j),(to_jsonb(l)-'custody_movement_id'-'owner_opening_obligation_id'),to_jsonb(m))::text,'UTF8')),'hex'))
 FROM crest.financial_events e JOIN crest.journal_entries j ON(j.business_id,j.event_id)=(e.business_id,e.id)
 JOIN crest.journal_lines l ON(l.business_id,l.entry_id)=(j.business_id,j.id)
 JOIN crest.account_mapping_versions m ON(m.business_id,m.id,m.account_id)=(l.business_id,l.fixed_mapping_id,l.account_id)
 JOIN crest.accounts a ON(a.business_id,a.id)=(m.business_id,m.account_id)
 JOIN crest.atomic_finance_groups g ON(g.business_id,g.id)=(e.business_id,e.group_id)
 JOIN crest_private.operations o ON(o.business_id,o.operation_id)=(g.business_id,g.operation_id)
 WHERE e.business_id=$1 AND e.id=$2 AND l.id=$3 AND e.template<>'P20' AND o.state='committed'
 AND m.purpose='fee' AND a.code='5300' AND a.account_type='expense' AND a.normal_side='debit' AND a.currency='USD'
 AND l.debit_cents>0 AND l.credit_cents=0;
$function$
;
RESET ROLE;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_private.validate_owner_actual_return_input(body jsonb) RETURNS void LANGUAGE plpgsql IMMUTABLE SET search_path=pg_catalog,pg_temp AS $input$
DECLARE ref jsonb;external jsonb;proof jsonb;item jsonb;BEGIN
 IF jsonb_typeof(body) IS DISTINCT FROM 'object' OR NOT body?&ARRAY['reference','originalSettlementId','actualOn','expectedFinanceSequence','channelId','channelVersion','custodySlices','contributionSlices','fundingElection','externalIdentity','receivedCents','evidence','reason','confirmedReceived','confirmedContribution'] OR body-ARRAY['reference','originalSettlementId','actualOn','expectedFinanceSequence','channelId','channelVersion','custodySlices','contributionSlices','fundingElection','externalIdentity','receivedCents','evidence','reason','confirmedReceived','confirmedContribution']<>'{}'::jsonb OR octet_length(body::text)>131072 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_ACTUAL_RETURN_INPUT_REQUIRED';END IF;
 ref:=body->'reference';external:=body->'externalIdentity';proof:=body->'evidence';
 IF jsonb_typeof(ref) IS DISTINCT FROM 'object' OR NOT ref?&ARRAY['operationId','recoveryEpoch','receiptId','contributionLotId','custodyLotId'] OR ref-ARRAY['operationId','recoveryEpoch','receiptId','contributionLotId','custodyLotId']<>'{}'::jsonb THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_ACTUAL_RETURN_INPUT_REQUIRED';END IF;
 FOR item IN SELECT value FROM jsonb_each(ref) UNION ALL SELECT body->'originalSettlementId' UNION ALL SELECT body->'channelId' LOOP
  IF jsonb_typeof(item) IS DISTINCT FROM 'string' OR item#>>'{}'!~'^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_ACTUAL_RETURN_INPUT_REQUIRED';END IF;
 END LOOP;
 IF(SELECT count(DISTINCT value) FROM jsonb_each(ref))<>5 OR EXISTS(SELECT FROM jsonb_each(ref) WHERE value=body->'originalSettlementId')
 OR jsonb_typeof(body->'actualOn') IS DISTINCT FROM 'string' OR body->>'actualOn'!~'^[0-9]{4}-[0-9]{2}-[0-9]{2}$' OR(body->>'actualOn')::date NOT BETWEEN DATE '1900-01-01' AND DATE '9999-12-31'
 OR body->'fundingElection' IS DISTINCT FROM '"contribution"'::jsonb OR body->'confirmedReceived' IS DISTINCT FROM 'true'::jsonb OR body->'confirmedContribution' IS DISTINCT FROM 'true'::jsonb
 OR jsonb_typeof(body->'receivedCents') IS DISTINCT FROM 'string' OR body->>'receivedCents'!~'^[1-9][0-9]{0,18}$' OR(body->>'receivedCents')::numeric>9223372036854775807
 OR jsonb_typeof(body->'expectedFinanceSequence') IS DISTINCT FROM 'string' OR body->>'expectedFinanceSequence'!~'^(0|[1-9][0-9]{0,18})$' OR(body->>'expectedFinanceSequence')::numeric>9223372036854775806
 OR jsonb_typeof(body->'channelVersion') IS DISTINCT FROM 'string' OR body->>'channelVersion'!~'^[1-9][0-9]{0,18}$' OR(body->>'channelVersion')::numeric>9223372036854775807
 OR jsonb_typeof(body->'reason') IS DISTINCT FROM 'string' OR char_length(body->>'reason') NOT BETWEEN 1 AND 1000 OR body->>'reason'<>btrim(body->>'reason') OR body->>'reason'~'[[:cntrl:]]'
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_ACTUAL_RETURN_INPUT_REQUIRED';END IF;
 IF crest_private.owner_return_reversal_slices(body->'custodySlices')<>(body->>'receivedCents')::numeric OR crest_private.owner_return_reversal_slices(body->'contributionSlices')<>(body->>'receivedCents')::numeric THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_ACTUAL_RETURN_SELECTION_REQUIRED';END IF;
 IF jsonb_typeof(external) IS DISTINCT FROM 'object' OR NOT external?&ARRAY['namespace','id','rawReference'] OR external-ARRAY['namespace','id','rawReference']<>'{}'::jsonb
 OR jsonb_typeof(external->'namespace') IS DISTINCT FROM 'string' OR external->>'namespace'!~'^[A-Za-z0-9][A-Za-z0-9_.-]{0,79}$'
 OR jsonb_typeof(external->'id') IS DISTINCT FROM 'string' OR char_length(external->>'id') NOT BETWEEN 1 AND 200 OR external->>'id'<>btrim(external->>'id') OR external->>'id'~'[[:cntrl:]]'
 OR jsonb_typeof(external->'rawReference') IS DISTINCT FROM 'string' OR char_length(external->>'rawReference') NOT BETWEEN 1 AND 1000 OR external->>'rawReference'<>btrim(external->>'rawReference') OR external->>'rawReference'~'[[:cntrl:]]'
 OR jsonb_typeof(proof) IS DISTINCT FROM 'object' OR NOT proof?&ARRAY['reference','sha256'] OR proof-ARRAY['reference','sha256']<>'{}'::jsonb
 OR jsonb_typeof(proof->'reference') IS DISTINCT FROM 'string' OR char_length(proof->>'reference') NOT BETWEEN 1 AND 1000 OR proof->>'reference'<>btrim(proof->>'reference') OR proof->>'reference'~'[[:cntrl:]]'
 OR jsonb_typeof(proof->'sha256') IS DISTINCT FROM 'string' OR proof->>'sha256'!~'^[a-f0-9]{64}$'
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_ACTUAL_RETURN_INPUT_REQUIRED';END IF;
END $input$;
CREATE FUNCTION crest_commands.record_fictional_owner_actual_capital_return(
 credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,expected_epoch uuid,body jsonb
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $post$
DECLARE auth jsonb;ref jsonb;operation uuid;digest text;claimed uuid;saved record;s crest.owner_settlements;v crest.money_channel_versions;mapping crest.account_mapping_versions;period record;c crest.owner_actual_capital_returns;post_group uuid;post_event uuid;post_movement uuid;post_journal uuid;external_id uuid;gross bigint;actual_on date;receipt jsonb;BEGIN
 PERFORM crest_private.validate_owner_actual_return_input(body);ref:=body->'reference';operation:=(ref->>'operationId')::uuid;gross:=(body->>'receivedCents')::bigint;actual_on:=(body->>'actualOn')::date;
 IF expected_epoch IS NULL OR(ref->>'recoveryEpoch')::uuid<>expected_epoch THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_ACTUAL_RETURN_INPUT_REQUIRED';END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 auth:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id',operation::text,true);
 PERFORM id FROM crest_private.finance_controls WHERE business_id=business FOR UPDATE;IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='FINANCE_ACCOUNT_SETUP_REQUIRED';END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 digest:=encode(sha256(convert_to(jsonb_build_array('finance.owner.actual_capital_return',1,business,actor,expected_epoch,body)::text,'UTF8')),'hex');
 SELECT * INTO saved FROM crest_private.operations WHERE business_id=business AND operation_id=operation;
 IF FOUND THEN
  IF(saved.actor_id,saved.command_type,saved.schema_version,saved.recovery_epoch,saved.payload_hash,saved.state) IS NOT DISTINCT FROM(actor,'finance.owner.actual_capital_return'::text,1,expected_epoch,digest,'committed'::text) THEN RETURN jsonb_build_object('state','committed','receipt',saved.result);END IF;
  RETURN jsonb_build_object('state','conflict','reason','operation');
 END IF;
 IF(SELECT coalesce(max(g.commit_sequence),0) FROM crest.atomic_finance_groups g WHERE g.business_id=business)<>(body->>'expectedFinanceSequence')::bigint THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='OWNER_ACTUAL_RETURN_SOURCE_CHANGED';END IF;
 SELECT * INTO STRICT s FROM crest.owner_settlements WHERE business_id=business AND id=(body->>'originalSettlementId')::uuid;
 IF s.kind<>'capital_return' OR s.flow<>'external' OR actual_on<s.actual_on OR actual_on>(clock_timestamp() AT TIME ZONE(auth->>'timezone'))::date THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_ACTUAL_RETURN_ORIGINAL_REQUIRED';END IF;
 SELECT * INTO v FROM crest.money_channel_versions WHERE business_id=business AND id=crest_private.owner_custody_receipt_channel(business,(body->>'channelId')::uuid,actual_on,auth->>'timezone');
 IF v.id IS NULL OR v.owner_actor_id<>s.owner_actor_id OR v.version<>(body->>'channelVersion')::bigint THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_ACTUAL_RETURN_CHANNEL_REQUIRED';END IF;
 SELECT * INTO STRICT mapping FROM crest.account_mapping_versions WHERE business_id=business AND id=crest_private.owner_funding_mapping(business,'owner_contribution',actual_on);
 SELECT * INTO STRICT period FROM crest_private.require_open_accounting_period(business,actual_on,auth->>'timezone');
 INSERT INTO crest_private.operations(business_id,operation_id,actor_id,command_type,schema_version,recovery_epoch,payload_hash,created_by,origin) VALUES(business,operation,actor,'finance.owner.actual_capital_return',1,expected_epoch,digest,actor,'manual') ON CONFLICT(business_id,operation_id) DO NOTHING RETURNING id INTO claimed;
 IF claimed IS NULL THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='OWNER_ACTUAL_RETURN_OPERATION_CHANGED';END IF;
 INSERT INTO crest.external_money_evidence(business_id,provider_namespace,external_account_id,id_namespace,external_id,raw_reference,normalization_rule,confirmed_on,signed_cents,currency) VALUES(business,v.provider_namespace,v.account_id,body->'externalIdentity'->>'namespace',body->'externalIdentity'->>'id',body->'externalIdentity'->>'rawReference','exact_case_v1',actual_on,gross,'USD') RETURNING id INTO external_id;
 INSERT INTO crest.owner_actual_capital_returns(id,business_id,original_settlement_id,channel_version_id,owner_actor_id,contribution_mapping_id,contribution_account_id,actual_on,cents,expected_finance_sequence,custody_slices,contribution_slices,contribution_lot_id,custody_lot_id,external_evidence_id,evidence,reason,confirmed_received,confirmed_contribution,operation_id,created_by)
 VALUES((ref->>'receiptId')::uuid,business,s.id,v.id,s.owner_actor_id,mapping.id,mapping.account_id,actual_on,gross,(body->>'expectedFinanceSequence')::bigint,body->'custodySlices',body->'contributionSlices',(ref->>'contributionLotId')::uuid,(ref->>'custodyLotId')::uuid,external_id,body->'evidence',body->>'reason',true,true,operation,actor) RETURNING * INTO c;
 INSERT INTO crest.atomic_finance_groups(business_id,commit_sequence,recovery_epoch,created_by,operation_id) VALUES(business,c.expected_finance_sequence+1,expected_epoch,actor,operation) RETURNING id INTO post_group;
 INSERT INTO crest.financial_events(business_id,group_id,event_sequence,owner_actual_capital_return_id,period_id,period_generation,effective_on,time_zone,template,template_version) VALUES(business,post_group,1,c.id,period.period_id,period.generation,actual_on,auth->>'timezone','P21',5) RETURNING id INTO post_event;
 INSERT INTO crest.owner_custody_movements(business_id,event_id,channel_id,channel_version_id,account_id,owner_actor_id,direction,cause,flow,cents,evidence_id) VALUES(business,post_event,v.channel_id,v.id,v.account_id,s.owner_actor_id,'increase','contribution','external',gross,external_id) RETURNING id INTO post_movement;
 INSERT INTO crest.owner_custody_lots(id,business_id,movement_id,cents) VALUES(c.custody_lot_id,business,post_movement,gross);
 INSERT INTO crest.owner_contribution_lots(id,business_id,event_id,owner_actor_id,account_id,cents,source_funding_split_id,source_correction_id,source_actual_return_id) VALUES(c.contribution_lot_id,business,post_event,s.owner_actor_id,mapping.account_id,gross,NULL,NULL,c.id);
 INSERT INTO crest.journal_entries(business_id,event_id,entry_sequence) VALUES(business,post_event,1) RETURNING id INTO post_journal;
 INSERT INTO crest.journal_lines(business_id,entry_id,account_id,fixed_mapping_id,purpose,debit_cents,credit_cents) VALUES(business,post_journal,mapping.account_id,mapping.id,'owner_actual_return_capital',0,gross);
 INSERT INTO crest.journal_lines(business_id,entry_id,account_id,custody_movement_id,purpose,debit_cents,credit_cents) VALUES(business,post_journal,v.account_id,post_movement,'owner_actual_return_custody',gross,0);
 receipt:=crest_private.owner_actual_return_snapshot(c);
 INSERT INTO crest_private.audit_events(business_id,operation_id,actor_id,created_by,entity_kind,entity_id,entity_version,action,reason,delta,origin) VALUES(business,operation,actor,actor,'owner_actual_capital_returns',c.id,1,'record',c.reason,jsonb_build_object('schemaVersion',1,'before',NULL,'after',receipt),'manual');
 UPDATE crest_private.operations SET state='committed',result_schema_version=1,result=receipt WHERE business_id=business AND operation_id=operation;
 RETURN jsonb_build_object('state','committed','receipt',receipt);
END $post$;
CREATE FUNCTION crest_commands.lookup_fictional_owner_actual_capital_return(
 credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,review_epoch uuid,original_epoch uuid,original_operation uuid,original_receipt uuid
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $lookup$
DECLARE saved record;c crest.owner_actual_capital_returns;receipt jsonb;event uuid;BEGIN
 IF review_epoch IS NULL OR original_epoch IS NULL OR original_operation IS NULL OR original_receipt IS NULL THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_ACTUAL_RETURN_INPUT_REQUIRED';END IF;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id',original_operation::text,true);
 SELECT * INTO saved FROM crest_private.operations WHERE business_id=business AND operation_id=original_operation;
 IF NOT FOUND THEN RETURN jsonb_build_object('state',CASE WHEN original_epoch=review_epoch THEN 'absent' ELSE 'review_required' END);END IF;
 IF saved.actor_id=actor AND saved.command_type='finance.owner.actual_capital_return.retire' AND saved.state='committed' AND saved.result->>'receiptId'=original_receipt::text AND saved.result->>'originalEpoch'=original_epoch::text THEN
  IF saved.schema_version<>1 OR saved.result_schema_version<>1 OR saved.result->>'businessId' IS DISTINCT FROM business::text OR saved.result->>'operationId' IS DISTINCT FROM original_operation::text OR saved.result->>'reviewEpoch' IS DISTINCT FROM saved.recovery_epoch::text
  OR saved.payload_hash IS DISTINCT FROM encode(sha256(convert_to(jsonb_build_array('finance.owner.actual_capital_return.retire',1,business,actor,saved.recovery_epoch,original_epoch,original_operation,original_receipt,saved.result->>'reason')::text,'UTF8')),'hex')
  OR NOT EXISTS(SELECT FROM crest_private.audit_events a WHERE(a.id,a.business_id,a.operation_id,a.actor_id,a.created_by,a.entity_kind,a.entity_id,a.entity_version,a.action,a.reason)=((saved.result->>'auditEventId')::uuid,business,original_operation,actor,actor,'owner_actual_capital_returns'::text,original_receipt,1,'retire'::text,saved.result->>'reason') AND a.delta=jsonb_build_object('schemaVersion',1,'before',NULL,'after',saved.result) AND a.origin='manual' AND a.import_row_id IS NULL)
  OR EXISTS(SELECT FROM crest.owner_actual_capital_returns stored_receipt WHERE(stored_receipt.business_id,stored_receipt.operation_id)=(business,original_operation))
  THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_ACTUAL_RETURN_RETIREMENT_REQUIRED';END IF;
  RETURN jsonb_build_object('state','retired','receipt',saved.result);
 END IF;
 IF saved.actor_id<>actor OR saved.command_type<>'finance.owner.actual_capital_return' OR saved.recovery_epoch<>original_epoch OR saved.state<>'committed' THEN RETURN jsonb_build_object('state','review_required');END IF;
 SELECT * INTO c FROM crest.owner_actual_capital_returns WHERE business_id=business AND id=original_receipt AND operation_id=original_operation;
 IF NOT FOUND THEN RETURN jsonb_build_object('state','review_required');END IF;
 SELECT e.id INTO STRICT event FROM crest.financial_events e WHERE(e.business_id,e.owner_actual_capital_return_id)=(business,c.id);
 PERFORM crest_private.verify_owner_actual_capital_return(business,event);receipt:=crest_private.owner_actual_return_snapshot(c);
 IF receipt IS DISTINCT FROM saved.result THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_ACTUAL_RETURN_ORIGINAL_REQUIRED';END IF;
 RETURN jsonb_build_object('state','committed','receipt',receipt);
END $lookup$;
CREATE FUNCTION crest_commands.retire_fictional_owner_actual_capital_return(
 credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,review_epoch uuid,original_epoch uuid,original_operation uuid,original_receipt uuid,reason text
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $retire$
DECLARE original jsonb;receipt jsonb;claimed uuid;digest text;audit uuid:=gen_random_uuid();BEGIN
 IF reason IS NULL OR char_length(reason) NOT BETWEEN 1 AND 1000 OR reason<>btrim(reason) OR reason~'[[:cntrl:]]' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_ACTUAL_RETURN_INPUT_REQUIRED';END IF;
 original:=crest_commands.lookup_fictional_owner_actual_capital_return($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12);
 IF original->>'state'<>'absent' THEN RETURN original;END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 PERFORM id FROM crest_private.finance_controls WHERE business_id=business FOR UPDATE;
 original:=crest_commands.lookup_fictional_owner_actual_capital_return($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12);
 IF original->>'state'<>'absent' THEN RETURN original;END IF;
 receipt:=jsonb_build_object('schemaVersion',1,'businessId',business,'operationId',original_operation,'receiptId',original_receipt,'originalEpoch',original_epoch,'reviewEpoch',review_epoch,'reason',reason,'auditEventId',audit);
 digest:=encode(sha256(convert_to(jsonb_build_array('finance.owner.actual_capital_return.retire',1,business,actor,review_epoch,original_epoch,original_operation,original_receipt,reason)::text,'UTF8')),'hex');
 INSERT INTO crest_private.operations(business_id,operation_id,actor_id,command_type,schema_version,recovery_epoch,payload_hash,created_by,origin) VALUES(business,original_operation,actor,'finance.owner.actual_capital_return.retire',1,review_epoch,digest,actor,'manual') ON CONFLICT(business_id,operation_id) DO NOTHING RETURNING id INTO claimed;
 IF claimed IS NULL THEN RETURN jsonb_build_object('state','conflict','reason','operation');END IF;
 INSERT INTO crest_private.audit_events(id,business_id,operation_id,actor_id,created_by,entity_kind,entity_id,entity_version,action,reason,delta,origin) VALUES(audit,business,original_operation,actor,actor,'owner_actual_capital_returns',original_receipt,1,'retire',reason,jsonb_build_object('schemaVersion',1,'before',NULL,'after',receipt),'manual');
 UPDATE crest_private.operations SET state='committed',result_schema_version=1,result=receipt WHERE business_id=business AND operation_id=original_operation;
 RETURN jsonb_build_object('state','retired','receipt',receipt);
END $retire$;
RESET ROLE;

-- Held actual-return source vocabulary. Generated by scripts/prepare-owner-actual-return157-source.mjs.
SET LOCAL ROLE crest_schema_owner;
DO $baseline$ BEGIN
 IF NOT EXISTS(SELECT FROM pg_proc WHERE oid='crest_private.business_source_dictionary_v14()'::regprocedure AND proowner='crest_schema_owner'::regrole AND NOT prosecdef AND encode(sha256(convert_to(replace(prosrc,E'\r\n',E'\n'),'UTF8')),'hex')='787df693008c55bd0591795e6fdc962d9e4563a97c30c984d45e6ba8269e8d54')
 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_ACTUAL_RETURN_SOURCE_BASELINE_REQUIRED';END IF;
END $baseline$;
CREATE FUNCTION crest_private.business_source_dictionary_v15()
RETURNS TABLE(source_name text,fields text[],business_column text)
LANGUAGE sql STABLE SET search_path=pg_catalog,pg_temp AS $dictionary$
 SELECT source_name,CASE WHEN source_name='crest.financial_events' THEN fields||ARRAY['owner_actual_capital_return_id']::text[] WHEN source_name='crest.owner_contribution_lots' THEN fields||ARRAY['source_actual_return_id']::text[] ELSE fields END,business_column
 FROM crest_private.business_source_dictionary_v14()
 UNION ALL SELECT 'crest.owner_actual_capital_returns',ARRAY['id','business_id','original_settlement_id','channel_version_id','owner_actor_id','contribution_mapping_id','contribution_account_id','actual_on','cents','expected_finance_sequence','custody_slices','contribution_slices','contribution_lot_id','custody_lot_id','external_evidence_id','evidence','reason','confirmed_received','confirmed_contribution','operation_id','created_by','created_at']::text[],'business_id'::text;
$dictionary$;
REVOKE ALL ON FUNCTION crest_private.business_source_dictionary_v15() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.business_source_dictionary_v15() TO crest_business_source_owner;
CREATE POLICY current_business_source_scope ON crest.owner_actual_capital_returns FOR SELECT TO crest_business_source_owner USING(business_id=nullif(current_setting('crest.business_source_business',true),'')::uuid);
DO $grant$ DECLARE d record;relation oid;projection text;BEGIN
 FOR d IN SELECT * FROM crest_private.business_source_dictionary_v15() WHERE source_name=ANY(ARRAY['crest.owner_actual_capital_returns','crest.financial_events','crest.owner_contribution_lots']::text[]) LOOP
  relation:=to_regclass(d.source_name);
  IF NOT EXISTS(SELECT FROM pg_class WHERE oid=relation AND relkind='r' AND relowner='crest_schema_owner'::regrole AND relrowsecurity AND relforcerowsecurity)
  OR d.fields IS DISTINCT FROM(SELECT array_agg(a.attname::text ORDER BY a.attnum) FROM pg_attribute a WHERE a.attrelid=relation AND a.attnum>0 AND NOT a.attisdropped)
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_ACTUAL_RETURN_SOURCE_SCHEMA_REQUIRED';END IF;
  SELECT string_agg(format('%I',field),',') INTO projection FROM unnest(d.fields) field;
  EXECUTE format('GRANT SELECT(%s) ON %s TO crest_business_source_owner',projection,relation::regclass);
  EXECUTE format('GRANT SELECT ON %s TO crest_backup_reader',relation::regclass);
 END LOOP;
END $grant$;
RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands TO crest_business_source_owner;
SET LOCAL ROLE crest_schema_owner;
CREATE FUNCTION crest_commands.business_source_page_v15(requested_business uuid,requested_source text,expected_snapshot text,after_key text[],page_size integer)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER
SET search_path=pg_catalog,pg_temp SET row_security=on SET timezone='UTC' SET datestyle='ISO, YMD' SET bytea_output='hex' SET extra_float_digits=3 AS $source$
DECLARE d record; source_oid oid; pk text[]; projection text; key_sql text; keys jsonb; data jsonb; snapshot_value text; token text; next_cursor jsonb; types jsonb;
BEGIN
 IF current_setting('transaction_isolation')<>'repeatable read' OR current_setting('transaction_read_only')<>'on'
 THEN RAISE EXCEPTION USING ERRCODE='25001',MESSAGE='BUSINESS_SOURCE_SNAPSHOT_REQUIRED'; END IF;
 IF page_size IS NULL OR page_size<1 OR page_size>100 OR requested_business IS NULL
  OR (after_key IS NOT NULL AND (expected_snapshot IS NULL OR cardinality(after_key)<1 OR cardinality(after_key)>16 OR array_position(after_key,NULL) IS NOT NULL))
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='BUSINESS_SOURCE_REQUEST_REQUIRED'; END IF;
 SELECT * INTO d FROM crest_private.business_source_dictionary_v15() WHERE source_name=requested_source;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='BUSINESS_SOURCE_REQUEST_REQUIRED'; END IF;
 PERFORM crest_commands.business_configuration_export_context(requested_business);
 PERFORM set_config('crest.business_source_business',requested_business::text,true);
 snapshot_value:=pg_current_snapshot()::text;
 IF octet_length(snapshot_value)>16384 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='BUSINESS_SOURCE_LIMIT'; END IF;
 token:=encode(sha256(convert_to(jsonb_build_array('crest.business.rows/owner-actual-return-sources-v1',requested_business,pg_backend_pid(),transaction_timestamp(),snapshot_value)::text,'UTF8')),'hex');
 IF expected_snapshot IS NOT NULL AND expected_snapshot<>token THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='BUSINESS_SOURCE_SNAPSHOT_CHANGED'; END IF;
 source_oid:=to_regclass(d.source_name);
 IF d.source_name=ANY(ARRAY['crest.owner_actual_capital_returns','crest.owner_contribution_movements','crest.owner_funding_corrections','crest.owner_funding_correction_consumptions','crest.owner_contribution_lots','crest.owner_obligations','crest.financial_events','crest.owner_custody_range_movements','crest.owner_capital_return_reversals','crest.journal_lines']) AND (d.fields IS DISTINCT FROM(SELECT array_agg(a.attname::text ORDER BY a.attnum) FROM pg_attribute a WHERE a.attrelid=source_oid AND a.attnum>0 AND NOT a.attisdropped)
 OR NOT EXISTS(SELECT FROM pg_class WHERE oid=source_oid AND relkind='r' AND relowner='crest_schema_owner'::regrole AND relrowsecurity AND relforcerowsecurity))
 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_ACTUAL_RETURN_SOURCE_SCHEMA_REQUIRED';END IF;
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
ALTER FUNCTION crest_commands.business_source_page_v15(uuid,text,text,text[],integer) OWNER TO crest_business_source_owner;
REVOKE ALL ON FUNCTION crest_commands.business_source_page_v15(uuid,text,text,text[],integer) FROM PUBLIC;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_business_source_owner;

-- Unregistered157 actual capital receipt report family. No default runtime admission.
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.verify_owner_actual_return_report_sources(business uuid,through_on date) RETURNS void LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $verify$
DECLARE event uuid;BEGIN
 IF business IS NULL OR business IS DISTINCT FROM nullif(current_setting('crest.business_id',true),'')::uuid OR through_on IS NULL THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_REPORT_SCOPE_REQUIRED';END IF;
 PERFORM crest_private.verify_owner_custody_sources(business);
 PERFORM crest_private.verify_owner_contribution_movements(business);
 PERFORM crest_private.verify_owner_obligation_capacity(business);
 FOR event IN SELECT e.id FROM crest.financial_events e WHERE e.business_id=business AND e.effective_on<=through_on LOOP PERFORM crest_private.verify_finance_event_posting(business,event);END LOOP;
END $verify$;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
REVOKE ALL ON FUNCTION crest_private.verify_owner_actual_return_report_sources(uuid,date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.verify_owner_actual_return_report_sources(uuid,date) TO crest_finance_account_owner;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_schema_owner;
CREATE FUNCTION crest_private.owner_actual_return_report_context(requested_business uuid,through_on date,zone text) RETURNS jsonb LANGUAGE plpgsql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on AS $context$
DECLARE event_count bigint; coverage_start date;
BEGIN
 IF through_on<DATE '1900-01-01' OR through_on>(statement_timestamp() AT TIME ZONE zone)::date THEN
  RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='FINANCE_REPORT_DATE_REQUIRED';
 END IF;
 PERFORM crest_private.verify_owner_actual_return_report_sources(requested_business,through_on);
 PERFORM crest_private.verify_opening_report_sources(requested_business,through_on);
 PERFORM crest_private.verify_transfer_report_sources(requested_business,through_on);
 PERFORM crest_private.verify_fee_report_sources(requested_business,through_on);
 SELECT count(*),min(e.effective_on) INTO event_count,coverage_start FROM crest.financial_events e
 WHERE e.business_id=requested_business AND e.effective_on<=through_on;
 IF EXISTS(SELECT FROM crest.financial_events e WHERE e.business_id=requested_business AND e.effective_on<=through_on
  AND (NOT (
   (e.template_version IN(1,2,3) AND e.template IN('P01','P02','P03','P04','P05','P06','P07','P08','P09','P10','P11','P12'))
   OR (true AND e.template_version=1 AND e.template IN('P14','P15','P17','P18','P19','P20','P27')) OR(e.template='P31' AND e.template_version=1 AND e.owner_settlement_id IS NOT NULL) OR(e.template='P21' AND e.template_version IN(2,3,4,5) AND num_nonnulls(e.owner_settlement_id,e.owner_funding_correction_id,e.owner_capital_return_reversal_id,e.owner_actual_capital_return_id)=1)))) THEN
  RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_REPORT_TEMPLATE_REVIEW_REQUIRED';
 END IF;
 IF EXISTS(
  SELECT FROM crest.financial_events e LEFT JOIN crest.journal_entries j
   ON j.business_id=e.business_id AND j.event_id=e.id
  LEFT JOIN LATERAL(SELECT count(*) AS n,sum(l.debit_cents::numeric) AS debit,sum(l.credit_cents::numeric) AS credit
   FROM crest.journal_lines l WHERE l.business_id=e.business_id AND l.entry_id=j.id) amounts ON true
  WHERE e.business_id=requested_business AND e.effective_on<=through_on
   AND ((e.zero_effect_reason IS NULL AND (j.id IS NULL OR amounts.n<2 OR amounts.debit IS DISTINCT FROM amounts.credit))
    OR (e.zero_effect_reason IS NOT NULL AND j.id IS NOT NULL))
 ) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_REPORT_LEDGER_CONTROL_FAILED';END IF;
 IF EXISTS(
  WITH booked AS (
   SELECT r.id,r.account_id,r.original_cents::numeric+coalesce((
    SELECT sum(d.signed_cents) FROM crest_private.receivable_posted_deltas(r.business_id,r.id) d WHERE d.effective_on<=through_on
   ),0) AS outstanding
   FROM crest.receivable_items r JOIN LATERAL crest_private.receivable_origin(r) issue ON true
   WHERE r.business_id=requested_business AND issue.effective_on<=through_on
  ), ledger AS (
   SELECT l.receivable_id,l.account_id,sum(l.debit_cents::numeric-l.credit_cents::numeric) AS balance
   FROM crest.journal_lines l JOIN crest.journal_entries j ON j.business_id=l.business_id AND j.id=l.entry_id
   JOIN crest.financial_events e ON e.business_id=j.business_id AND e.id=j.event_id
   WHERE l.business_id=requested_business AND l.receivable_id IS NOT NULL AND e.effective_on<=through_on
   GROUP BY l.receivable_id,l.account_id
  )
  SELECT FROM booked b FULL JOIN ledger l ON l.receivable_id=b.id AND l.account_id=b.account_id
  WHERE b.id IS NULL OR l.receivable_id IS NULL OR b.outstanding<0 OR b.outstanding IS DISTINCT FROM l.balance
 ) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_REPORT_RECEIVABLE_CONTROL_FAILED';END IF;
 IF EXISTS(
  WITH source AS (
   SELECT m.id,m.event_id,m.account_id,m.signed_cents FROM crest.money_movements m
   JOIN crest.financial_events e ON e.business_id=m.business_id AND e.id=m.event_id
   WHERE m.business_id=requested_business AND e.effective_on<=through_on
  ), ledger AS (
   SELECT l.money_movement_id,j.event_id,l.account_id,(l.debit_cents::numeric-l.credit_cents::numeric) AS net
   FROM crest.journal_lines l JOIN crest.journal_entries j ON j.business_id=l.business_id AND j.id=l.entry_id
   JOIN crest.financial_events e ON e.business_id=j.business_id AND e.id=j.event_id
   WHERE l.business_id=requested_business AND l.money_movement_id IS NOT NULL AND e.effective_on<=through_on
  )
  SELECT FROM source s FULL JOIN ledger l ON l.money_movement_id=s.id AND l.event_id=s.event_id AND l.account_id=s.account_id
  WHERE s.id IS NULL OR l.money_movement_id IS NULL OR s.signed_cents IS DISTINCT FROM l.net
 ) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_REPORT_MONEY_CONTROL_FAILED';END IF;
 -- A no-movement correction adjusts the recorded account. It must match the
 -- retained source and ties independently of the verified external-movement rows.
 IF EXISTS(
  WITH corrections AS (
   SELECT e.id AS event_id,s.money_account_id AS account_id,-s.cents::numeric AS cents
   FROM crest.collection_failures s
   JOIN crest.financial_events e ON (e.business_id,e.collection_failure_id)=(s.business_id,s.id)
   WHERE s.business_id=requested_business AND s.kind='recording_error' AND e.effective_on<=through_on
  ), ledger AS (
   SELECT e.id AS event_id,l.account_id,(l.debit_cents::numeric-l.credit_cents::numeric) AS cents
   FROM crest.journal_lines l JOIN crest.journal_entries j ON (j.business_id,j.id)=(l.business_id,l.entry_id)
   JOIN crest.financial_events e ON (e.business_id,e.id)=(j.business_id,j.event_id)
   WHERE l.business_id=requested_business AND l.purpose='collection_failure_money'
    AND l.money_movement_id IS NULL AND e.effective_on<=through_on
  )
  SELECT FROM corrections c FULL JOIN ledger l ON (l.event_id,l.account_id)=(c.event_id,c.account_id)
  WHERE c.event_id IS NULL OR l.event_id IS NULL OR c.cents IS DISTINCT FROM l.cents
 ) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_REPORT_MONEY_CONTROL_FAILED';END IF;
 IF EXISTS(
  WITH ordinary_lots AS (
   SELECT l.id,l.account_id,l.original_cents::numeric-coalesce((
    SELECT sum(a.last_cent::numeric-a.first_cent+1) FROM crest.fund_lot_range_consumptions a
    JOIN crest.financial_events applied ON applied.business_id=a.business_id
     AND ((a.fund_application_id IS NOT NULL AND applied.fund_application_id=a.fund_application_id)
      OR (a.tip_realization_id IS NOT NULL AND applied.tip_realization_id=a.tip_realization_id)
      OR (a.service_refund_id IS NOT NULL AND applied.service_refund_id=a.service_refund_id)
      OR (a.excess_return_id IS NOT NULL AND applied.excess_return_id=a.excess_return_id)
      OR (a.collection_failure_component_id IS NOT NULL AND EXISTS(
       SELECT FROM crest.collection_failure_components c
       WHERE (c.business_id,c.id,c.collection_failure_id)=(a.business_id,a.collection_failure_component_id,applied.collection_failure_id))))
    WHERE a.business_id=l.business_id AND a.fund_lot_id=l.id AND applied.effective_on<=through_on
   ),0) AS available FROM crest.customer_fund_lots l
   JOIN crest.financial_events e ON e.business_id=l.business_id AND (e.unapplication_id=l.unapplication_id OR e.id=l.receipt_event_id OR e.id=l.receipt_tip_event_id OR e.id=l.collection_failure_recredit_event_id OR (e.template='P27' AND e.opening_cutover_id=l.opening_cutover_id AND l.opening_item_id IS NOT NULL) OR EXISTS(SELECT FROM crest.collection_failure_settlement_components cc
    WHERE (cc.business_id,cc.id,cc.settlement_id)=(l.business_id,l.collection_failure_settlement_component_id,e.collection_failure_settlement_id)))
   WHERE l.business_id=requested_business AND e.effective_on<=through_on
  ), refund_due AS (
   SELECT q.fund_lot_id,q.account_id,sum(q.remaining_cents) AS cents
   FROM crest_private.fictional_refund_due_amounts(requested_business,through_on) q
   GROUP BY q.fund_lot_id,q.account_id
  ), journal AS (
   SELECT l.fund_lot_id,l.account_id,
    coalesce(sum(l.credit_cents::numeric-l.debit_cents::numeric) FILTER(WHERE l.refund_transfer_adjustment_id IS NULL),0) AS ordinary,
    coalesce(sum(l.credit_cents::numeric-l.debit_cents::numeric) FILTER(WHERE l.refund_transfer_adjustment_id IS NOT NULL),0) AS refund_due
   FROM crest.journal_lines l JOIN crest.journal_entries j ON j.business_id=l.business_id AND j.id=l.entry_id
   JOIN crest.financial_events e ON e.business_id=j.business_id AND e.id=j.event_id
   WHERE l.business_id=requested_business AND e.effective_on<=through_on AND l.fund_lot_id IS NOT NULL
   GROUP BY l.fund_lot_id,l.account_id
  )
  SELECT FROM ordinary_lots a FULL JOIN journal j ON (j.fund_lot_id,j.account_id)=(a.id,a.account_id)
  FULL JOIN refund_due d ON (d.fund_lot_id,d.account_id)=
   (coalesce(a.id,j.fund_lot_id),coalesce(a.account_id,j.account_id))
  WHERE a.id IS NULL OR a.available<0 OR a.available IS DISTINCT FROM coalesce(j.ordinary,0)
   OR coalesce(d.cents,0)<0 OR coalesce(d.cents,0) IS DISTINCT FROM coalesce(j.refund_due,0)
 ) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_REPORT_CUSTOMER_FUNDS_CONTROL_FAILED';END IF;
 IF EXISTS(
  WITH booked AS (
   SELECT component.account_id,sum(component.credit_cents::numeric-component.debit_cents::numeric) AS cents
   FROM crest.opening_posted_components component JOIN crest.opening_cutovers cutover
    ON cutover.business_id=component.business_id AND cutover.id=component.cutover_id
   WHERE component.business_id=requested_business AND component.source_kind='tax_liability' AND cutover.cutover_on<=through_on
   GROUP BY component.account_id
   UNION ALL
   SELECT m.account_id,sum(m.cents::numeric) AS cents
   FROM crest.invoice_tax_payable_movements m JOIN crest.financial_events e ON e.business_id=m.business_id AND e.id=m.event_id
   WHERE m.business_id=requested_business AND e.effective_on<=through_on GROUP BY m.account_id
   UNION ALL
   SELECT t.tax_account_id,sum(t.tax_cents::numeric)
   FROM crest.tip_realizations t JOIN crest.financial_events e ON e.business_id=t.business_id AND e.tip_realization_id=t.id
   WHERE t.business_id=requested_business AND t.tax_cents>0 AND e.effective_on<=through_on GROUP BY t.tax_account_id
   UNION ALL
   SELECT t.tax_account_id,-sum(r.tax_cents::numeric)
   FROM crest.tip_returns r JOIN crest.tip_realizations t ON (t.business_id,t.id)=(r.business_id,r.tip_realization_id)
   JOIN crest.financial_events e ON (e.business_id,e.tip_return_id)=(r.business_id,r.id) AND e.template='P10'
   WHERE r.business_id=requested_business AND r.tax_cents>0 AND e.effective_on<=through_on GROUP BY t.tax_account_id
   UNION ALL
   SELECT t.tax_account_id,-sum(c.tax_cents::numeric)
   FROM crest.collection_failure_components c
   JOIN crest.tip_realizations t ON (t.business_id,t.id)=(c.business_id,c.tip_realization_id)
   JOIN crest.financial_events e ON (e.business_id,e.collection_failure_id)=(c.business_id,c.collection_failure_id)
   WHERE c.business_id=requested_business AND c.tax_cents>0 AND e.effective_on<=through_on GROUP BY t.tax_account_id
   UNION ALL
   SELECT c.tax_account_id,-sum(c.tax_cents::numeric)
   FROM crest.invoice_credits c JOIN crest.financial_events e ON e.business_id=c.business_id AND e.invoice_credit_id=c.id
   WHERE c.business_id=requested_business AND c.tax_cents>0 AND e.effective_on<=through_on GROUP BY c.tax_account_id
   UNION ALL
   SELECT t.tax_account_id,sum(t.tax_cents::numeric)
   FROM crest.tip_realizations t JOIN LATERAL crest_private.tip_generation_posting(t) posted ON posted.effective_on<=through_on
   WHERE t.business_id=requested_business AND t.restored_settlement_component_id IS NOT NULL AND t.tax_cents>0 GROUP BY t.tax_account_id
  ), source AS (
   SELECT account_id,sum(cents) AS cents FROM booked GROUP BY account_id
  ), ledger AS (
   SELECT l.account_id,sum(l.credit_cents::numeric-l.debit_cents::numeric) AS cents
   FROM crest.journal_lines l JOIN crest.journal_entries j ON j.business_id=l.business_id AND j.id=l.entry_id
   JOIN crest.financial_events e ON e.business_id=j.business_id AND e.id=j.event_id
   JOIN crest.accounts a ON a.business_id=l.business_id AND a.id=l.account_id
   WHERE l.business_id=requested_business AND a.control_kind='tax_payable' AND e.effective_on<=through_on
   GROUP BY l.account_id
  )
  SELECT FROM source s FULL JOIN ledger l ON l.account_id=s.account_id
  WHERE s.account_id IS NULL OR l.account_id IS NULL OR s.cents IS DISTINCT FROM l.cents
 ) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_REPORT_TAX_CONTROL_FAILED';END IF;
 IF true THEN
  PERFORM crest_private.verify_supplier_payables_report(requested_business,through_on);
 END IF;
 RETURN jsonb_build_object('schemaVersion',15,'businessId',requested_business,'currency','USD','timeZone',zone,
  'throughOn',to_char(through_on,'YYYY-MM-DD'),'observedAt',
  to_char(statement_timestamp() AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),
  'postedEventCount',event_count::text,'coverageStart',to_char(coverage_start,'YYYY-MM-DD'),
  'refundDue',crest_private.fictional_refund_due_body(requested_business,through_on),
  'coverage',jsonb_build_object('complete',false,'openingBalancesIncluded',EXISTS(SELECT FROM crest.opening_cutovers c WHERE c.business_id=requested_business AND c.cutover_on<=through_on),'reconciliationVerified',false,
   'templates',jsonb_build_array('P01','P02','P03','P04','P05','P06','P07','P08','P09','P10','P11','P12')||
    CASE WHEN true THEN jsonb_build_array('P14','P15','P17','P18','P19','P20','P21','P31','P27') ELSE '[]'::jsonb END),
  'controls',jsonb_build_object('ledgerBalanced',true,'receivablesTie',true,'moneyMovementsTie',true,'customerFundsTie',true,'taxPayableTie',true)||
   CASE WHEN true THEN jsonb_build_object('supplierPayablesTie',true,'openingSourcesTie',true,'feeSourcesTie',true,'ownerSourcesTie',true) ELSE '{}'::jsonb END);
END $context$;
RESET ROLE;
REVOKE ALL ON FUNCTION crest_private.owner_actual_return_report_context(uuid,date,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.owner_actual_return_report_context(uuid,date,text) TO crest_finance_account_owner;

SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.read_fictional_trial_balance_v15(credential_hash bytea,expected_session uuid,expected_actor uuid,expected_issuer text,expected_subject uuid,expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,through_on date) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $read$
DECLARE auth jsonb; zone text; selected date; result jsonb;
BEGIN
 auth:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 zone:=auth->>'timezone';selected:=coalesce(through_on,(statement_timestamp() AT TIME ZONE zone)::date);
 PERFORM set_config('crest.business_id',requested_business::text,true);
 SELECT crest_private.owner_actual_return_report_context(requested_business,selected,zone)||
  crest_private.fictional_trial_balance_body(requested_business,selected) INTO result;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 RETURN result;
END $read$;
RESET ROLE;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_trial_balance_v15(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,date) FROM PUBLIC;

SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.read_fictional_recorded_income_statement_v6(credential_hash bytea,expected_session uuid,expected_actor uuid,expected_issuer text,expected_subject uuid,expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,from_on date,through_on date) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $income$
DECLARE authority jsonb; zone text; result jsonb;
BEGIN
 authority:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 zone:=authority->>'timezone';
 IF from_on IS NULL OR through_on IS NULL OR from_on<DATE '1900-01-01'
    OR through_on<from_on OR through_on>(statement_timestamp() AT TIME ZONE zone)::date THEN
  RAISE EXCEPTION USING ERRCODE='22023', MESSAGE='FINANCE_REPORT_DATE_REQUIRED';
 END IF;
 PERFORM set_config('crest.business_id',requested_business::text,true);
 WITH context AS MATERIALIZED (
  SELECT crest_private.owner_actual_return_report_context(requested_business,through_on,zone) AS value
 ), movements AS (
  SELECT l.account_id,sum(l.debit_cents::numeric) AS debit,sum(l.credit_cents::numeric) AS credit
  FROM crest.financial_events e
  JOIN crest.journal_entries j ON (j.business_id,j.event_id)=(e.business_id,e.id)
  JOIN crest.journal_lines l ON (l.business_id,l.entry_id)=(j.business_id,j.id)
  WHERE e.business_id=requested_business AND e.effective_on BETWEEN from_on AND through_on AND e.template<>'P27'
  GROUP BY l.account_id
 ), accounts AS (
  SELECT a.id,a.code,a.account_type,v.name,v.active,m.debit,m.credit
  FROM movements m JOIN crest.accounts a ON a.business_id=requested_business AND a.id=m.account_id
  JOIN LATERAL (
   SELECT name,active FROM crest.account_versions v
   WHERE v.business_id=a.business_id AND v.account_id=a.id ORDER BY version DESC LIMIT 1
  ) v ON true
  WHERE a.account_type IN ('revenue','contra_revenue','expense')
 ), lines AS (
  SELECT *,credit-debit AS income,CASE
   WHEN account_type='revenue' AND code='4000' THEN 'service_revenue'
   WHEN account_type='revenue' AND code='4100' THEN 'tips_revenue'
   WHEN account_type='revenue' THEN 'other_income'
   WHEN account_type='contra_revenue' AND code='4900' THEN 'discounts'
   WHEN account_type='contra_revenue' AND code='4910' THEN 'returns'
   WHEN account_type='contra_revenue' THEN 'other_contra_revenue'
   ELSE 'expense'
  END AS section FROM accounts
 )
 SELECT jsonb_build_object(
  'schemaVersion',6,'businessId',requested_business,'currency','USD',
  'timeZone',zone,'observedAt',context.value->'observedAt',
  'fromOn',to_char(from_on,'YYYY-MM-DD'),'throughOn',context.value->'throughOn',
  'coverageStart',context.value->'coverageStart','coverage',context.value->'coverage',
  'controls',context.value->'controls',
  'rows',coalesce((SELECT jsonb_agg(jsonb_build_object(
   'section',section,'accountId',id,'code',code,'name',name,'active',active,
   'debitCents',debit::text,'creditCents',credit::text,'incomeCents',income::text
  ) ORDER BY section COLLATE "C",code COLLATE "C",id) FROM lines),'[]'::jsonb),
  'netIncomeCents',(SELECT coalesce(sum(income),0)::text FROM lines)
 ) INTO result FROM context;
 IF jsonb_array_length(result->'rows')>5000 THEN
  RAISE EXCEPTION USING ERRCODE='54000', MESSAGE='FINANCE_REPORT_ACCOUNT_LIMIT';
 END IF;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 RETURN result;
END $income$;
RESET ROLE;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_recorded_income_statement_v6(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,date,date) FROM PUBLIC;

SET LOCAL ROLE crest_schema_owner;
CREATE FUNCTION crest_private.fictional_journal_body_v20(requested_business uuid,through_on date,requested_account uuid,after_line uuid,page_limit integer,expected_source_sha256 text) RETURNS jsonb LANGUAGE plpgsql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on AS $journal$
DECLARE body jsonb; found_cursor boolean; source_sha text;
BEGIN
 IF page_limit IS NULL OR page_limit NOT BETWEEN 1 AND 100
  OR (after_line IS NULL) IS DISTINCT FROM (expected_source_sha256 IS NULL)
  OR (expected_source_sha256 IS NOT NULL AND expected_source_sha256!~'^[a-f0-9]{64}$')
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='FINANCE_REPORT_CURSOR_REQUIRED'; END IF;
 IF requested_account IS NOT NULL AND NOT EXISTS(SELECT FROM crest.accounts WHERE business_id=requested_business AND id=requested_account)
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='FINANCE_REPORT_ACCOUNT_REQUIRED'; END IF;
 WITH ledger AS MATERIALIZED (
  SELECT line.id AS line_id,event.id AS event_id,entry.id AS entry_id,event.effective_on,
   CASE WHEN event.template='P27' THEN 0 ELSE 1 END AS opening_order,groups.commit_sequence,event.event_sequence,entry.entry_sequence,
   event.template,line.purpose,line.account_id,account.code,version.name,line.debit_cents,line.credit_cents,
   groups.operation_id,
   jsonb_build_object('kind',CASE WHEN event.owner_actual_capital_return_id IS NOT NULL THEN 'owner_actual_capital_return' WHEN event.owner_capital_return_reversal_id IS NOT NULL THEN 'owner_capital_return_reversal' WHEN event.owner_funding_correction_id IS NOT NULL THEN 'owner_funding_correction' WHEN event.owner_settlement_id IS NOT NULL THEN 'owner_settlement' WHEN event.refund_transfer_adjustment_id IS NOT NULL THEN 'refund_transfer_adjustment' ELSE CASE event.template
    WHEN 'P01' THEN 'invoice' WHEN 'P02' THEN 'invoice' WHEN 'P03' THEN 'payment'
    WHEN 'P04' THEN 'fund_application' WHEN 'P05' THEN 'unapplication' WHEN 'P06' THEN 'tip_realization'
    WHEN 'P07' THEN 'invoice_credit' WHEN 'P08' THEN 'service_refund' WHEN 'P09' THEN 'excess_return'
    WHEN 'P10' THEN 'tip_return' WHEN 'P11' THEN CASE WHEN event.collection_failure_id IS NOT NULL THEN 'collection_failure'
     WHEN event.collection_failure_recredit_id IS NOT NULL THEN 'collection_failure_recredit' ELSE 'collection_failure_settlement' END
    WHEN 'P12' THEN 'posted_expense' WHEN 'P14' THEN 'supplier_payable' WHEN 'P15' THEN 'supplier_settlement'
    WHEN 'P17' THEN 'business_transfer_leg' WHEN 'P19' THEN 'business_transfer_leg' WHEN 'P18' THEN CASE WHEN event.opening_transfer_settlement_id IS NOT NULL THEN 'opening_transfer_settlement' ELSE 'business_transfer_leg' END WHEN 'P20' THEN 'money_account_fee' WHEN 'P27' THEN 'opening_cutover' END END,
    'id',coalesce(event.owner_actual_capital_return_id,event.owner_capital_return_reversal_id,event.owner_funding_correction_id,event.owner_settlement_id,event.invoice_id,event.payment_id,event.fund_application_id,event.unapplication_id,event.tip_realization_id,
     event.invoice_credit_id,event.service_refund_id,event.excess_return_id,event.tip_return_id,event.refund_transfer_adjustment_id,event.collection_failure_id,
     event.collection_failure_recredit_id,event.collection_failure_settlement_id,event.posted_expense_id,
     event.supplier_payable_id,event.supplier_payable_settlement_id,event.opening_cutover_id,event.business_transfer_leg_id,event.opening_transfer_settlement_id,event.money_account_fee_id))
    ||CASE WHEN event.template='P27' THEN jsonb_build_object('componentId',component.id,'componentKind',component.source_kind,
      'sourceId',component.source_id,'sourceItemId',component.source_item_id,'sourceVersion',component.basis->>'sourceVersion',
      'sourceSha256',component.basis->>'sourceSha256') ELSE '{}'::jsonb END AS source,
   refs.value AS source_references,
   sum(line.debit_cents::numeric-line.credit_cents::numeric) OVER(PARTITION BY line.account_id
    ORDER BY event.effective_on,CASE WHEN event.template='P27' THEN 0 ELSE 1 END,groups.commit_sequence,
     event.event_sequence,entry.entry_sequence,line.id ROWS UNBOUNDED PRECEDING)::text AS running_balance
  FROM crest.journal_lines line
  JOIN crest.journal_entries entry ON entry.business_id=line.business_id AND entry.id=line.entry_id
  JOIN crest.financial_events event ON event.business_id=entry.business_id AND event.id=entry.event_id
  JOIN crest.atomic_finance_groups groups ON groups.business_id=event.business_id AND groups.id=event.group_id
  JOIN crest.accounts account ON account.business_id=line.business_id AND account.id=line.account_id
  JOIN LATERAL(SELECT v.name FROM crest.account_versions v WHERE v.business_id=account.business_id AND v.account_id=account.id
   ORDER BY v.version DESC LIMIT 1) version ON true
  LEFT JOIN crest.opening_posted_components component ON component.business_id=line.business_id AND component.id=line.opening_component_id
  LEFT JOIN crest.customer_fund_applications application ON application.business_id=event.business_id AND application.id=event.fund_application_id
  LEFT JOIN crest.receivable_items receivable ON receivable.business_id=line.business_id AND receivable.id=coalesce(line.receivable_id,application.receivable_id)
  LEFT JOIN crest.excess_receipt_returns returned ON returned.business_id=event.business_id AND returned.id=event.excess_return_id
  LEFT JOIN crest.refund_transfer_adjustments adjustment ON adjustment.business_id=event.business_id AND adjustment.id=event.refund_transfer_adjustment_id
  LEFT JOIN crest.customer_fund_lots lot ON lot.business_id=line.business_id AND lot.id=coalesce(line.fund_lot_id,application.fund_lot_id,returned.fund_lot_id,adjustment.fund_lot_id)
  LEFT JOIN crest.supplier_payable_settlements settlement ON settlement.business_id=event.business_id AND settlement.id=event.supplier_payable_settlement_id
  LEFT JOIN crest.supplier_payables payable ON payable.business_id=line.business_id AND payable.id=coalesce(line.supplier_payable_id,settlement.payable_id)
  LEFT JOIN crest.business_transfer_legs transfer_leg ON(transfer_leg.business_id,transfer_leg.id)=(event.business_id,event.business_transfer_leg_id)
  LEFT JOIN crest.opening_transfer_settlements opening_transfer ON(opening_transfer.business_id,opening_transfer.id)=(event.business_id,event.opening_transfer_settlement_id)
  LEFT JOIN crest.money_account_fees money_fee ON(money_fee.business_id,money_fee.id)=(event.business_id,event.money_account_fee_id)
  CROSS JOIN LATERAL (
   SELECT coalesce(jsonb_agg(jsonb_build_object('kind',r.kind,'id',r.id) ORDER BY r.kind COLLATE "C",r.id),'[]'::jsonb) AS value
   FROM(SELECT DISTINCT kind,id FROM(VALUES
    ('invoice',coalesce(event.invoice_id,receivable.invoice_id)),('invoice_item',line.invoice_item_id),('payment',event.payment_id),
    ('posted_expense',event.posted_expense_id),('receivable',receivable.id),('money_movement',line.money_movement_id),
    ('allocation',line.allocation_event_id),('unapplication',coalesce(line.unapplication_id,event.unapplication_id)),
    ('fund_lot',lot.id),('funding_origin',lot.origin_id),('funding_partition',lot.parent_partition_id),
    ('fund_application',coalesce(line.fund_application_id,event.fund_application_id)),('tip_realization',coalesce(line.tip_realization_id,event.tip_realization_id)),
    ('invoice_credit',event.invoice_credit_id),('service_refund',event.service_refund_id),('excess_return',event.excess_return_id),('tip_return',event.tip_return_id),
    ('collection_failure',event.collection_failure_id),('collection_failure_component',line.collection_failure_component_id),
    ('refund_transfer_adjustment',event.refund_transfer_adjustment_id),('collection_failure_recredit',event.collection_failure_recredit_id),
    ('prior_refund_event',adjustment.prior_event_id),('original_refund_event',adjustment.original_event_id),
    ('collection_failure_settlement',event.collection_failure_settlement_id),('collection_failure_settlement_component',line.collection_failure_settlement_component_id),
    ('supplier_bill',payable.bill_id),('supplier_payable',payable.id),('supplier_settlement',settlement.id),
    ('opening_cutover',event.opening_cutover_id),('opening_cutover',lot.opening_cutover_id),('opening_cutover',payable.opening_cutover_id),
    ('opening_component',component.id),('opening_source',component.source_id),('opening_item',component.source_item_id),
    ('opening_receivable_origin',receivable.opening_origin_id),('opening_funds_item',lot.opening_item_id),('opening_supplier_bill',payable.opening_bill_id),
    ('customer',coalesce(receivable.customer_id,lot.customer_id,component.customer_id)),
    ('business_transfer_leg',event.business_transfer_leg_id),('business_transfer',transfer_leg.transfer_id),
    ('opening_transfer_settlement',event.opening_transfer_settlement_id),('opening_component',opening_transfer.component_id),
    ('money_account_fee',event.money_account_fee_id),('fee_component',money_fee.fee_component_id),('owner_settlement',event.owner_settlement_id),('owner_funding_correction',event.owner_funding_correction_id),('owner_capital_return_reversal',event.owner_capital_return_reversal_id),('owner_actual_capital_return',event.owner_actual_capital_return_id),('custody_movement',line.custody_movement_id),('owner_opening_obligation',line.owner_opening_obligation_id)
   ) candidate(kind,id) WHERE id IS NOT NULL) r
  ) refs
  WHERE line.business_id=requested_business AND event.effective_on<=through_on
   AND (requested_account IS NULL OR line.account_id=requested_account)
 ), ordered AS MATERIALIZED (
  SELECT *,row_number() OVER(ORDER BY effective_on,opening_order,commit_sequence,event_sequence,entry_sequence,line_id) AS position
  FROM ledger
 ), snapshot AS (
  SELECT encode(sha256(convert_to(jsonb_build_array(requested_business,through_on,requested_account,
   coalesce(jsonb_agg(to_jsonb(ordered) ORDER BY position),'[]'::jsonb))::text,'UTF8')),'hex') AS sha FROM ordered
 ), page AS MATERIALIZED (
  SELECT * FROM ordered WHERE after_line IS NULL OR position>(SELECT position FROM ordered WHERE line_id=after_line)
  ORDER BY position LIMIT page_limit+1
 ), listed AS (
  SELECT * FROM page ORDER BY position LIMIT page_limit
 )
 SELECT jsonb_build_object('rows',(SELECT coalesce(jsonb_agg(jsonb_build_object(
  'lineId',line_id,'eventId',event_id,'entryId',entry_id,'effectiveOn',effective_on,'commitSequence',commit_sequence::text,
  'eventSequence',event_sequence::text,'entrySequence',entry_sequence::text,'template',template,'purpose',purpose,
  'accountId',account_id,'code',code,'name',name,'debitCents',debit_cents::text,'creditCents',credit_cents::text,
  'runningBalanceCents',running_balance,'operationId',operation_id,'source',source,'references',source_references) ORDER BY position),'[]'::jsonb) FROM listed),
  'hasMore',(SELECT count(*)>page_limit FROM page),'nextAfterLineId',CASE WHEN(SELECT count(*)>page_limit FROM page)
    THEN(SELECT line_id FROM listed ORDER BY position DESC LIMIT 1) END,'sourceSha256',snapshot.sha),
  after_line IS NULL OR EXISTS(SELECT FROM ordered WHERE line_id=after_line),snapshot.sha
 INTO body,found_cursor,source_sha FROM snapshot;
 IF NOT found_cursor THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='FINANCE_REPORT_CURSOR_REQUIRED'; END IF;
 IF expected_source_sha256 IS NOT NULL AND expected_source_sha256<>source_sha
 THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='FINANCE_REPORT_SNAPSHOT_CHANGED'; END IF;
 RETURN body;
END $journal$;
RESET ROLE;
REVOKE ALL ON FUNCTION crest_private.fictional_journal_body_v20(uuid,date,uuid,uuid,integer,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.fictional_journal_body_v20(uuid,date,uuid,uuid,integer,text) TO crest_finance_account_owner;

SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.read_fictional_journal_v20(
 credential_hash bytea,expected_session uuid,expected_actor uuid,expected_issuer text,expected_subject uuid,
 expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,through_on date,
 requested_account uuid,after_line uuid,page_limit integer,expected_source_sha256 text
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $read$
DECLARE auth jsonb; zone text; selected date; result jsonb;
BEGIN
 auth:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 zone:=auth->>'timezone';selected:=coalesce(through_on,(statement_timestamp() AT TIME ZONE zone)::date);
 PERFORM set_config('crest.business_id',requested_business::text,true);
 SELECT crest_private.owner_actual_return_report_context(requested_business,selected,zone)||
  crest_private.fictional_journal_body_v20(requested_business,selected,requested_account,after_line,page_limit,expected_source_sha256)
  ||jsonb_build_object('schemaVersion',20) INTO result;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 RETURN result;
END $read$;
RESET ROLE;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_journal_v20(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,date,uuid,uuid,integer,text) FROM PUBLIC;

SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.read_fictional_receivable_aging_v157(credential_hash bytea, expected_session uuid, expected_actor uuid, expected_issuer text, expected_subject uuid, expected_provider_session uuid, provider_valid_until timestamp with time zone, requested_business uuid, through_on date)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'pg_temp'
 SET row_security TO 'on'
AS $function$
DECLARE auth jsonb; zone text; selected date; result jsonb;
BEGIN
 auth:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 zone:=auth->>'timezone';
 selected:=coalesce(through_on,(statement_timestamp() AT TIME ZONE zone)::date);
 PERFORM set_config('crest.business_id',requested_business::text,true);
 -- Validate all posted controls and derive balances in the same SQL snapshot.
 WITH verified AS MATERIALIZED (
  SELECT crest_private.owner_actual_return_report_context(requested_business,selected,zone) AS context
 ), outstanding AS MATERIALIZED (
  SELECT r.id, i.id AS invoice_id, i.invoice_number, i.issued_on, r.due_on,
   r.customer_id,CASE WHEN issue.source_kind='opening' THEN customer.display_name ELSE i.customer_snapshot->>'displayName' END AS customer_name,
   issue.opening_origin_id,issue.cutover_id,issue.legacy_reference,issue.effective_on AS opened_on,
   r.original_cents::numeric+coalesce(d.change_cents,0) AS cents,
   greatest(selected-r.due_on,0) AS overdue
  FROM crest.receivable_items r
  LEFT JOIN crest.invoices i ON (i.business_id,i.id,i.customer_id)=(r.business_id,r.invoice_id,r.customer_id)
  JOIN crest.customers customer ON customer.business_id=r.business_id AND customer.id=r.customer_id
  JOIN LATERAL crest_private.receivable_origin(r) issue ON true
  LEFT JOIN LATERAL (
   SELECT sum(signed_cents) AS change_cents FROM crest_private.receivable_posted_deltas(r.business_id,r.id)
   WHERE effective_on<=selected
  ) d ON true
  WHERE r.business_id=requested_business AND issue.effective_on<=selected
 ), open_items AS MATERIALIZED (
  SELECT * FROM outstanding WHERE cents>0
 ), first_page AS (
  SELECT * FROM open_items ORDER BY due_on,id LIMIT 100
 ), totals AS (
  SELECT count(*)::text AS count,coalesce(sum(cents),0)::text AS total,
   coalesce(sum(cents) FILTER(WHERE overdue=0),0)::text AS current_amount,
   coalesce(sum(cents) FILTER(WHERE overdue BETWEEN 1 AND 30),0)::text AS days_1_30,
   coalesce(sum(cents) FILTER(WHERE overdue BETWEEN 31 AND 60),0)::text AS days_31_60,
   coalesce(sum(cents) FILTER(WHERE overdue BETWEEN 61 AND 90),0)::text AS days_61_90,
   coalesce(sum(cents) FILTER(WHERE overdue>90),0)::text AS days_91_plus
  FROM open_items
 )
 SELECT jsonb_build_object('schemaVersion',CASE WHEN EXISTS(SELECT FROM outstanding WHERE opening_origin_id IS NOT NULL) THEN 2 ELSE 1 END,'businessId',requested_business,'throughOn',v.context->>'throughOn',
   'observedAt',v.context->>'observedAt','timeZone',zone,'currency','USD',
   'scope',CASE WHEN EXISTS(SELECT FROM outstanding WHERE opening_origin_id IS NOT NULL) THEN 'posted-receivables' ELSE 'posted-invoices' END,'itemCount',t.count,'totalCents',t.total,
   'buckets',jsonb_build_object('current',t.current_amount,'days1To30',t.days_1_30,'days31To60',t.days_31_60,
    'days61To90',t.days_61_90,'days91Plus',t.days_91_plus),
   'rows',coalesce((
    SELECT jsonb_agg(jsonb_build_object('receivableId',p.id,'invoiceId',p.invoice_id,'invoiceNumber',p.invoice_number,
     'customerId',p.customer_id,'customerName',p.customer_name,'issuedOn',to_char(p.issued_on,'YYYY-MM-DD'),
     'dueOn',to_char(p.due_on,'YYYY-MM-DD'),'outstandingCents',p.cents::text,'daysOverdue',p.overdue)
     || CASE WHEN p.opening_origin_id IS NULL THEN '{}'::jsonb ELSE jsonb_build_object('opening',jsonb_build_object(
      'originId',p.opening_origin_id,'cutoverId',p.cutover_id,'reference',p.legacy_reference,'openedOn',to_char(p.opened_on,'YYYY-MM-DD'))) END
     ORDER BY p.due_on,p.id) FROM first_page p
   ),'[]'::jsonb))
 INTO result FROM verified v CROSS JOIN totals t;
 RETURN result;
END $function$;
RESET ROLE;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_receivable_aging_v157(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,date) FROM PUBLIC;

SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.read_fictional_customer_funds_v157(
 credential_hash bytea,expected_session uuid,expected_actor uuid,expected_issuer text,expected_subject uuid,
 expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,through_on date
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $funds$
DECLARE auth jsonb; zone text; selected date; result jsonb; ties boolean;
BEGIN
 auth:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 zone:=auth->>'timezone';
 selected:=coalesce(through_on,(statement_timestamp() AT TIME ZONE zone)::date);
 PERFORM set_config('crest.business_id',requested_business::text,true);
 WITH verified AS MATERIALIZED (
  SELECT crest_private.owner_actual_return_report_context(requested_business,selected,zone) AS context
 ), ledger AS MATERIALIZED (
  SELECT j.fund_lot_id,sum(j.credit_cents::numeric-j.debit_cents::numeric) AS cents
  FROM crest.journal_lines j
  JOIN crest.accounts a ON (a.business_id,a.id)=(j.business_id,j.account_id)
  JOIN crest.journal_entries entry ON (entry.business_id,entry.id)=(j.business_id,j.entry_id)
  JOIN crest.financial_events e ON (e.business_id,e.id)=(entry.business_id,entry.event_id)
  WHERE j.business_id=requested_business AND a.code='2000' AND e.effective_on<=selected
   AND j.refund_transfer_adjustment_id IS NULL
  GROUP BY j.fund_lot_id
 ), lots AS MATERIALIZED (
  SELECT l.id,l.origin_id,l.customer_id,c.display_name,e.effective_on,d.cents,
   l.opening_cutover_id,l.opening_item_id,original.external_id AS original_reference,
   CASE WHEN l.opening_item_id IS NOT NULL THEN least(d.cents,l.opening_refundable_cents::numeric-coalesce((
    SELECT sum(returned.cents::numeric) FROM crest.excess_receipt_returns returned
    JOIN crest.customer_fund_lots descendant ON descendant.business_id=returned.business_id AND descendant.id=returned.fund_lot_id
    JOIN crest.financial_events outgoing ON outgoing.business_id=returned.business_id AND outgoing.excess_return_id=returned.id
    WHERE descendant.business_id=l.business_id AND descendant.origin_id=l.origin_id AND descendant.parent_partition_id=l.parent_partition_id
     AND outgoing.effective_on<=selected
   ),0)) END AS refundable_cents
  FROM ledger d
  JOIN crest.customer_fund_lots l ON (l.business_id,l.id)=(requested_business,d.fund_lot_id)
  JOIN crest.customers c ON (c.business_id,c.id)=(l.business_id,l.customer_id)
  JOIN crest.funding_origins root ON root.business_id=l.business_id AND root.id=l.origin_id
  LEFT JOIN crest.opening_funds_origins original ON original.business_id=root.business_id AND original.id=root.opening_root_id
  JOIN crest.financial_events e ON e.business_id=l.business_id AND (e.unapplication_id=l.unapplication_id OR e.id=l.receipt_event_id OR e.id=l.receipt_tip_event_id OR e.id=l.collection_failure_recredit_event_id OR (e.template='P27' AND e.opening_cutover_id=l.opening_cutover_id AND l.opening_item_id IS NOT NULL) OR EXISTS(SELECT FROM crest.collection_failure_settlement_components cc
    WHERE (cc.business_id,cc.id,cc.settlement_id)=(l.business_id,l.collection_failure_settlement_component_id,e.collection_failure_settlement_id)))
  WHERE d.cents>0 AND e.effective_on<=selected
 ), totals AS (
  SELECT count(*)::text AS count,coalesce(sum(cents),0) AS cents FROM lots
 )
 SELECT jsonb_build_object('schemaVersion',CASE WHEN(v.context->'coverage'->>'openingBalancesIncluded')::boolean THEN 2 ELSE 1 END,'businessId',requested_business,'throughOn',v.context->>'throughOn',
   'observedAt',v.context->>'observedAt','timeZone',zone,'currency','USD',
   'lotCount',t.count,'totalCents',t.cents::text,'rows',coalesce((
    SELECT jsonb_agg(jsonb_build_object('lotId',p.id,'originId',p.origin_id,'customerId',p.customer_id,
     'customerName',p.display_name,'heldOn',to_char(p.effective_on,'YYYY-MM-DD'),'heldCents',p.cents::text)
     || CASE WHEN p.opening_cutover_id IS NULL THEN '{}'::jsonb ELSE jsonb_build_object('opening',jsonb_build_object(
      'cutoverId',p.opening_cutover_id,'itemId',p.opening_item_id,'reference',p.original_reference,
      'openedOn',to_char(p.effective_on,'YYYY-MM-DD'),'refundableCents',p.refundable_cents::text)) END
     ORDER BY p.effective_on,p.id)
    FROM (SELECT * FROM lots ORDER BY effective_on,id LIMIT 100) p
   ),'[]'::jsonb)),
   t.cents=(SELECT coalesce(sum(cents),0) FROM ledger)
    AND NOT EXISTS(SELECT FROM ledger WHERE fund_lot_id IS NULL OR cents<0)
    AND NOT EXISTS(SELECT FROM lots WHERE refundable_cents<0)
 INTO result,ties FROM verified v CROSS JOIN totals t;
 IF ties IS DISTINCT FROM true THEN
  RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_REPORT_CUSTOMER_FUNDS_CONTROL_FAILED';
 END IF;
 RETURN result;
END $funds$;
RESET ROLE;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_customer_funds_v157(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,date) FROM PUBLIC;

SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.read_fictional_period_close_balance_controls_v5(credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,requested_period uuid,expected_generation bigint) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $controls$
DECLARE auth jsonb; period crest.accounting_periods; current_generation bigint; today date; as_of date; checked jsonb; rows jsonb; body jsonb;
BEGIN
 IF requested_period IS NULL OR expected_generation IS NULL OR expected_generation<0 THEN
  RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='PERIOD_CLOSE_INPUT_REQUIRED'; END IF;
 auth:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 IF current_setting('transaction_isolation')<>'read committed' THEN
  RAISE EXCEPTION USING ERRCODE='25001',MESSAGE='PERIOD_CLOSE_READ_COMMITTED_REQUIRED'; END IF;
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id','',true);
 PERFORM f.id FROM crest_private.finance_controls f WHERE f.business_id=business FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_NOT_READY'; END IF;
 auth:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 SELECT p.* INTO period FROM crest.accounting_periods p WHERE p.business_id=business AND p.id=requested_period;
 IF NOT FOUND OR period.time_zone IS DISTINCT FROM auth->>'timezone' THEN
  RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='PERIOD_CLOSE_SCOPE_REQUIRED'; END IF;
 SELECT coalesce(max(l.generation),0) INTO current_generation FROM crest.accounting_period_locks l WHERE l.business_id=business AND l.period_id=requested_period;
 IF current_generation<>expected_generation THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='PERIOD_CLOSE_GENERATION_CONFLICT'; END IF;
 today:=(clock_timestamp() AT TIME ZONE period.time_zone)::date;as_of:=least(today,period.through_on);
 IF as_of<period.starts_on THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='PERIOD_CLOSE_NOT_STARTED'; END IF;
 checked:=crest_private.owner_actual_return_report_context(business,as_of,period.time_zone);
 IF checked->'controls'->'taxPayableTie' IS DISTINCT FROM 'true'::jsonb THEN
  RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='PERIOD_CLOSE_TAX_CONTROL_REQUIRED'; END IF;
 WITH lines AS MATERIALIZED (
  SELECT l.account_id,l.debit_cents,l.credit_cents,l.opening_component_id,l.money_movement_id,l.purpose,e.effective_on,
   (l.opening_component_id IS NOT NULL OR l.money_movement_id IS NOT NULL OR
    (l.purpose='transfer_transit' AND EXISTS(SELECT FROM crest.business_transfer_legs t JOIN crest.account_mapping_versions m ON(m.business_id,m.id)=(t.business_id,t.transit_mapping_id) WHERE(t.business_id,t.id)=(business,l.business_transfer_leg_id) AND e.business_transfer_leg_id=t.id AND e.opening_transfer_settlement_id IS NULL AND m.account_id=l.account_id AND m.purpose='transfer_transit' AND t.actual_on=e.effective_on AND t.kind IN('dispatch','arrival','return') AND e.template=CASE WHEN t.kind='dispatch' THEN 'P17' ELSE 'P18' END AND l.debit_cents=CASE WHEN t.kind='dispatch' THEN t.gross_cents ELSE 0 END AND l.credit_cents=CASE WHEN t.kind='dispatch' THEN 0 ELSE t.gross_cents END)) OR
    (l.purpose='opening_transfer_transit' AND EXISTS(SELECT FROM crest.opening_transfer_settlements t JOIN crest.opening_posted_components c ON(c.business_id,c.id)=(t.business_id,t.component_id) JOIN crest.opening_cutovers o ON(o.business_id,o.id)=(c.business_id,c.cutover_id) WHERE(t.business_id,t.id)=(business,l.opening_transfer_settlement_id) AND e.opening_transfer_settlement_id=t.id AND e.business_transfer_leg_id IS NULL AND c.source_kind='transfer_transit' AND c.account_id=l.account_id AND t.actual_on=e.effective_on AND t.actual_on>=o.cutover_on AND e.template='P18' AND l.debit_cents=0 AND l.credit_cents=t.gross_cents)) OR
    (l.purpose='collection_failure_money' AND EXISTS(SELECT FROM crest.collection_failures f
     WHERE(f.business_id,f.id,f.money_account_id)=(business,e.collection_failure_id,l.account_id) AND f.kind='recording_error'))) AS covered
  FROM crest.journal_lines l JOIN crest.journal_entries j ON(j.business_id,j.id)=(l.business_id,l.entry_id)
  JOIN crest.financial_events e ON(e.business_id,e.id)=(j.business_id,j.event_id)
  WHERE l.business_id=business AND e.effective_on<=as_of
 ),ledger AS (
  SELECT account_id,sum(debit_cents::numeric-credit_cents) AS cents,count(*) FILTER(WHERE NOT covered) AS uncovered,
   count(*) FILTER(WHERE effective_on>=period.starts_on) AS period_count FROM lines GROUP BY account_id
 ),opening AS (
  SELECT c.account_id,sum(c.debit_cents::numeric-c.credit_cents) AS cents,count(*) AS n
  FROM crest.opening_posted_components c JOIN crest.opening_cutovers o ON(o.business_id,o.id)=(c.business_id,c.cutover_id)
  WHERE c.business_id=business AND o.cutover_on<=as_of GROUP BY c.account_id
 ),money AS (
  SELECT m.account_id,sum(m.signed_cents::numeric) AS cents,count(*) AS n FROM crest.money_movements m
  JOIN crest.financial_events e ON(e.business_id,e.id)=(m.business_id,m.event_id)
  WHERE m.business_id=business AND e.effective_on<=as_of GROUP BY m.account_id
 ),corrections AS (
  SELECT f.money_account_id AS account_id,-sum(f.cents::numeric) AS cents,count(*) AS n FROM crest.collection_failures f
  JOIN crest.financial_events e ON(e.business_id,e.collection_failure_id)=(f.business_id,f.id)
  WHERE f.business_id=business AND f.kind='recording_error' AND e.effective_on<=as_of GROUP BY f.money_account_id
 ),transfer_activity AS (
  SELECT m.account_id,sum(CASE WHEN t.kind='dispatch' THEN t.gross_cents::numeric ELSE -t.gross_cents::numeric END) AS cents,count(*) AS n
  FROM crest.business_transfer_legs t JOIN crest.financial_events e ON(e.business_id,e.business_transfer_leg_id)=(t.business_id,t.id)
  JOIN crest.account_mapping_versions m ON(m.business_id,m.id)=(t.business_id,t.transit_mapping_id)
  WHERE t.business_id=business AND t.kind IN('dispatch','arrival','return') AND e.effective_on<=as_of AND m.purpose='transfer_transit' GROUP BY m.account_id
  UNION ALL
  SELECT c.account_id,-sum(t.gross_cents::numeric),count(*) FROM crest.opening_transfer_settlements t
  JOIN crest.financial_events e ON(e.business_id,e.opening_transfer_settlement_id)=(t.business_id,t.id)
  JOIN crest.opening_posted_components c ON(c.business_id,c.id)=(t.business_id,t.component_id)
  JOIN crest.opening_cutovers o ON(o.business_id,o.id)=(c.business_id,c.cutover_id)
  WHERE t.business_id=business AND c.source_kind='transfer_transit' AND e.effective_on<=as_of AND o.cutover_on<=as_of GROUP BY c.account_id
 ),transfers AS (SELECT account_id,sum(cents) AS cents,sum(n) AS n FROM transfer_activity GROUP BY account_id
 ),candidates AS (
  SELECT a.id,a.code,v.name,a.control_kind,a.normal_side,a.account_type,a.report_role,
   CASE WHEN a.control_kind='tax_payable' THEN 'tax_classification'
    WHEN a.control_kind IN('cash','checks') THEN 'cash_and_checks'
    WHEN a.control_kind='transfer_transit' THEN 'transit'
    WHEN a.control_kind='owner_custody' THEN 'owner_custody'
    WHEN a.account_type='liability' THEN 'debt_and_other_liabilities' ELSE 'assets_and_prepaids' END AS requirement,
   coalesce(l.cents,0) AS book,coalesce(o.cents,0) AS opening_cents,coalesce(o.n,0) AS opening_count,
   coalesce(m.cents,0) AS money_cents,coalesce(m.n,0) AS money_count,coalesce(c.cents,0) AS correction_cents,
   coalesce(c.n,0) AS correction_count,coalesce(t.cents,0) AS transfer_cents,coalesce(t.n,0) AS transfer_count,coalesce(l.uncovered,0) AS uncovered,coalesce(l.period_count,0) AS period_count,
   EXISTS(SELECT FROM crest.money_channel_versions ch WHERE ch.business_id=business AND ch.account_id=a.id
    AND ch.effective_from<=as_of AND ch.active AND ch.kind IN('cash','checks') AND NOT EXISTS(
     SELECT FROM crest.money_channel_versions later WHERE later.business_id=ch.business_id AND later.channel_id=ch.channel_id
      AND later.effective_from>ch.effective_from AND later.effective_from<=as_of)) AS physical_channel
  FROM crest.accounts a JOIN LATERAL(SELECT r.name FROM crest.account_versions r WHERE(r.business_id,r.account_id)=(a.business_id,a.id) ORDER BY r.version DESC LIMIT 1)v ON true
  LEFT JOIN ledger l ON l.account_id=a.id LEFT JOIN opening o ON o.account_id=a.id LEFT JOIN money m ON m.account_id=a.id LEFT JOIN corrections c ON c.account_id=a.id LEFT JOIN transfers t ON t.account_id=a.id
  WHERE a.business_id=business AND(a.control_kind IN('tax_payable','cash','checks','transfer_transit','owner_custody','fixed_asset','accumulated_depreciation','prepaid','debt','due_owner')
   OR(a.control_kind IS NULL AND a.account_type IN('asset','liability')))
   AND((a.created_at AT TIME ZONE period.time_zone)::date<=as_of OR l.account_id IS NOT NULL OR o.account_id IS NOT NULL OR m.account_id IS NOT NULL
    OR EXISTS(SELECT FROM crest.money_channel_versions ch WHERE ch.business_id=business AND ch.account_id=a.id AND ch.effective_from<=as_of))
  ORDER BY a.id LIMIT 513
 ) SELECT coalesce(jsonb_agg(jsonb_build_object('accountId',x.id,'code',x.code,'name',x.name,'controlKind',x.control_kind,'normalSide',x.normal_side,'accountType',x.account_type,'reportRole',x.report_role,
  'requirement',x.requirement,'bookCents',x.book::text,'openingCents',x.opening_cents::text,'openingComponentCount',x.opening_count::text,
  'moneyCents',x.money_cents::text,'moneyMovementCount',x.money_count::text,'recordingErrorCents',x.correction_cents::text,'recordingErrorCount',x.correction_count::text,
  'transferCents',x.transfer_cents::text,'transferLegCount',x.transfer_count::text,
  'periodLineCount',x.period_count::text,'uncoveredLineCount',CASE WHEN x.control_kind='tax_payable' THEN NULL ELSE x.uncovered::text END,
  'sourceCents',CASE WHEN x.control_kind='tax_payable' THEN NULL ELSE(x.opening_cents+x.money_cents+x.correction_cents+x.transfer_cents)::text END,
  'sourceState',CASE WHEN x.control_kind='tax_payable' THEN 'kernel_verified' WHEN x.uncovered>0 THEN 'unavailable'
   WHEN x.book<>x.opening_cents+x.money_cents+x.correction_cents+x.transfer_cents THEN 'mismatch'
   WHEN x.control_kind IN('cash','owner_custody','transfer_transit') AND x.book<0 THEN 'economic_violation' ELSE 'matched' END,
  'activePhysicalChannel',x.physical_channel,'evidenceRequired',x.book<>0 OR x.opening_count>0 OR x.period_count>0 OR x.physical_channel
 ) ORDER BY x.id),'[]'::jsonb) INTO rows FROM candidates x;
 IF jsonb_array_length(rows)>512 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='PERIOD_CLOSE_INVENTORY_CAPACITY_REQUIRED'; END IF;
 body:=jsonb_build_object('profile','crest.period-close-balance-control-inventory.v2','businessId',business,'periodId',period.id,
  'periodGeneration',current_generation::text,'periodState',CASE WHEN current_generation%2=1 THEN 'locked' ELSE 'open' END,
  'startsOn',period.starts_on,'throughOn',period.through_on,'timeZone',period.time_zone,'asOfOn',as_of,'observedBusinessOn',today,
  'periodElapsed',period.through_on<today,'rows',rows,'arithmeticInventoryComplete',true,'taxArithmeticVerified',true,
  'physicalEvidenceVerified',false,'classificationReviewVerified',false,'completeExceptionInventory',false,'lockAuthorized',false,'lockPerformed',false);
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 RETURN body||jsonb_build_object('sourceSha256',encode(sha256(convert_to((body-'observedBusinessOn')::text,'UTF8')),'hex'));
END $controls$;
RESET ROLE;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_period_close_balance_controls_v5(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint) FROM PUBLIC;

SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.save_fictional_period_close_physical_count_v157(
 credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,
 epoch uuid,operation uuid,expected_revision bigint,body jsonb
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $save$
DECLARE digest text;claimed uuid;existing crest_private.operations;inventory jsonb;account jsonb;item jsonb;items jsonb;stored crest.period_close_physical_counts;
 total numeric:=0;postdated boolean:=false;latest bigint;ordinal integer:=0;kind text;receipt jsonb;
BEGIN
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 IF operation IS NULL OR expected_revision IS NULL OR expected_revision NOT BETWEEN 0 AND 9223372036854775806 OR jsonb_typeof(body) IS DISTINCT FROM 'object' OR octet_length(body::text)>2097152
  OR NOT body?&ARRAY['schemaVersion','businessId','periodId','periodGeneration','accountId','sourceSha256','asOfOn','observedAt','reason','evidence','detail']
  OR body-ARRAY['schemaVersion','businessId','periodId','periodGeneration','accountId','sourceSha256','asOfOn','observedAt','reason','evidence','detail']<>'{}'
  OR body->'schemaVersion' IS DISTINCT FROM '1'::jsonb OR body->>'businessId' IS DISTINCT FROM business::text
  OR crest_private.opening_worksheet_note(body->'reason') IS NOT TRUE OR crest_private.opening_worksheet_document(body->'evidence') IS NOT TRUE
  OR body->>'periodGeneration'!~'^(0|[1-9][0-9]{0,18})$' OR body->>'observedAt'!~'^\d{4}-\d{2}-\d{2}T([01][0-9]|2[0-3]):[0-5][0-9]:[0-5][0-9]\.\d{6}Z$'
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='PERIOD_CLOSE_COUNT_REVIEW_REQUIRED'; END IF;
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id',operation::text,true);
 digest:=encode(sha256(convert_to(jsonb_build_array('finance.period_close_count.save',1,business,actor,epoch,expected_revision::text,body)::text,'UTF8')),'hex');
 INSERT INTO crest_private.operations(business_id,operation_id,actor_id,command_type,schema_version,recovery_epoch,payload_hash,created_by,origin)
 VALUES(business,operation,actor,'finance.period_close_count.save',1,epoch,digest,actor,'manual') ON CONFLICT(business_id,operation_id) DO NOTHING RETURNING id INTO claimed;
 IF claimed IS NULL THEN
  SELECT * INTO existing FROM crest_private.operations o WHERE(o.business_id,o.operation_id,o.actor_id)=(business,operation,actor) AND o.command_type='finance.period_close_count.save' AND o.state='committed';
  IF NOT FOUND OR(existing.recovery_epoch,existing.payload_hash) IS DISTINCT FROM(epoch,digest) THEN RETURN jsonb_build_object('state','conflict','reason','operation'); END IF;
  PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
  RETURN jsonb_build_object('state','committed','receipt',existing.result);
 END IF;
 inventory:=crest_commands.read_fictional_period_close_balance_controls_v5($1,$2,$3,$4,$5,$6,$7,$8,(body->>'periodId')::uuid,(body->>'periodGeneration')::bigint);
 IF inventory->>'periodState'<>'open' OR inventory->'periodElapsed'<>'true'::jsonb OR inventory->>'asOfOn' IS DISTINCT FROM inventory->>'throughOn'
  OR body->>'sourceSha256' IS DISTINCT FROM inventory->>'sourceSha256' OR body->>'asOfOn' IS DISTINCT FROM inventory->>'asOfOn'
  OR ((body->>'observedAt')::timestamptz AT TIME ZONE(inventory->>'timeZone'))::date IS DISTINCT FROM (inventory->>'asOfOn')::date
 THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='PERIOD_CLOSE_COUNT_SOURCE_CONFLICT'; END IF;
 SELECT value INTO account FROM jsonb_array_elements(inventory->'rows') WHERE value->>'accountId'=body->>'accountId';
 IF account IS NULL OR account->>'controlKind' NOT IN('cash','checks') THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='PERIOD_CLOSE_COUNT_ACCOUNT_REQUIRED'; END IF;
 kind:=CASE WHEN account->>'controlKind'='cash' THEN 'cash_count' ELSE 'check_inventory' END;
 SELECT coalesce(max(c.revision),0) INTO latest FROM crest.period_close_physical_counts c WHERE(c.business_id,c.period_id,c.account_id)=(business,(body->>'periodId')::uuid,(body->>'accountId')::uuid);
 IF latest<>expected_revision THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='PERIOD_CLOSE_COUNT_REVISION_CONFLICT'; END IF;
 IF jsonb_typeof(body->'detail') IS DISTINCT FROM 'object' OR body->'detail'->>'kind' IS DISTINCT FROM kind
  OR (body->'detail')-ARRAY['kind',CASE WHEN kind='cash_count' THEN 'locations' ELSE 'checks' END]<>'{}'
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='PERIOD_CLOSE_COUNT_REVIEW_REQUIRED'; END IF;
 items:=body->'detail'->(CASE WHEN kind='cash_count' THEN 'locations' ELSE 'checks' END);
 IF jsonb_typeof(items) IS DISTINCT FROM 'array' OR jsonb_array_length(items)>(CASE WHEN kind='cash_count' THEN 128 ELSE 1000 END) OR(kind='cash_count' AND jsonb_array_length(items)=0) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='PERIOD_CLOSE_COUNT_REVIEW_REQUIRED'; END IF;
 FOR item IN SELECT value FROM jsonb_array_elements(items) LOOP
  IF jsonb_typeof(item) IS DISTINCT FROM 'object' OR jsonb_typeof(item->'amountCents') IS DISTINCT FROM 'string' OR item->>'amountCents'!~'^(0|[1-9][0-9]{0,18})$'
   OR(item->>'amountCents')::numeric>9223372036854775807 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='PERIOD_CLOSE_COUNT_REVIEW_REQUIRED'; END IF;
  total:=total+(item->>'amountCents')::numeric;
  IF kind='cash_count' THEN
   IF NOT item?&ARRAY['itemId','location','amountCents'] OR item-ARRAY['itemId','location','amountCents']<>'{}' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='PERIOD_CLOSE_COUNT_REVIEW_REQUIRED'; END IF;
  ELSE
   IF NOT item?&ARRAY['itemId','sourceNamespace','externalId','payer','receivedOn','datedOn','amountCents','evidence'] OR item-ARRAY['itemId','sourceNamespace','externalId','payer','receivedOn','datedOn','amountCents','evidence']<>'{}'
    OR(item->>'amountCents')::bigint<=0 OR(item->>'receivedOn')::date>(inventory->>'asOfOn')::date OR crest_private.opening_worksheet_document(item->'evidence') IS NOT TRUE THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='PERIOD_CLOSE_COUNT_REVIEW_REQUIRED'; END IF;
   postdated:=postdated OR(item->>'datedOn')::date>(inventory->>'asOfOn')::date;
  END IF;
 END LOOP;
 -- The collector intentionally clears operation scope. Restore it before append.
 PERFORM set_config('crest.operation_id',operation::text,true);
 INSERT INTO crest.period_close_physical_counts(business_id,period_id,account_id,revision,period_generation,source_sha256,as_of_on,time_zone,observed_at,kind,book_cents,counted_cents,source_state,review_state,evidence_reference,evidence_sha256,reason,operation_id,recovery_epoch,audit_event_id,recorded_by)
 VALUES(business,(body->>'periodId')::uuid,(body->>'accountId')::uuid,expected_revision+1,(body->>'periodGeneration')::bigint,inventory->>'sourceSha256',(body->>'asOfOn')::date,inventory->>'timeZone',(body->>'observedAt')::timestamptz,kind,(account->>'bookCents')::numeric,total,account->>'sourceState',CASE WHEN total=(account->>'bookCents')::numeric AND account->>'sourceState'='matched' AND NOT postdated THEN 'review_ready' ELSE 'needs_review' END,body->'evidence'->>'reference',body->'evidence'->>'sha256',body->>'reason',operation,epoch,gen_random_uuid(),actor) RETURNING * INTO stored;
 FOR item IN SELECT value FROM jsonb_array_elements(items) LOOP
  ordinal:=ordinal+1;
  IF kind='cash_count' THEN
   INSERT INTO crest.period_close_cash_count_locations(business_id,count_id,sequence,item_id,location,amount_cents) VALUES(business,stored.id,ordinal,(item->>'itemId')::uuid,item->>'location',(item->>'amountCents')::bigint);
  ELSE
   INSERT INTO crest.period_close_check_count_items(business_id,count_id,sequence,item_id,source_namespace,external_id,payer,received_on,dated_on,amount_cents,evidence_reference,evidence_sha256)
   VALUES(business,stored.id,ordinal,(item->>'itemId')::uuid,item->>'sourceNamespace',item->>'externalId',item->>'payer',(item->>'receivedOn')::date,(item->>'datedOn')::date,(item->>'amountCents')::bigint,item->'evidence'->>'reference',item->'evidence'->>'sha256');
  END IF;
 END LOOP;
 receipt:=crest_private.period_close_physical_count_receipt(stored);
 INSERT INTO crest_private.audit_events(id,business_id,operation_id,actor_id,created_by,entity_kind,entity_id,entity_version,action,reason,delta,origin)
 VALUES(stored.audit_event_id,business,operation,actor,actor,'period_close_physical_counts',stored.id,stored.revision,'review',body->>'reason',jsonb_build_object('schemaVersion',1,'before',NULL,'after',receipt),'manual');
 UPDATE crest_private.operations o SET state='committed',result_schema_version=1,result=receipt WHERE(o.business_id,o.operation_id)=(business,operation);
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 RETURN jsonb_build_object('state','committed','receipt',receipt);
END $save$;
RESET ROLE;
REVOKE ALL ON FUNCTION crest_commands.save_fictional_period_close_physical_count_v157(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,bigint,jsonb) FROM PUBLIC;

SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.read_fictional_period_close_physical_counts_v157(
 credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,requested_period uuid,expected_generation bigint
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $read$
DECLARE inventory jsonb;rows jsonb;body jsonb;
BEGIN
 inventory:=crest_commands.read_fictional_period_close_balance_controls_v5($1,$2,$3,$4,$5,$6,$7,$8,$9,$10);
 WITH latest AS(SELECT DISTINCT ON(c.account_id)c.* FROM crest.period_close_physical_counts c
  WHERE(c.business_id,c.period_id)=(business,requested_period) ORDER BY c.account_id,c.revision DESC LIMIT 513)
 SELECT coalesce(jsonb_agg(crest_private.period_close_physical_count_view(c::crest.period_close_physical_counts,inventory) ORDER BY c.account_id),'[]'::jsonb) INTO rows FROM latest c;
 IF jsonb_array_length(rows)>512 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='PERIOD_CLOSE_COUNT_CAPACITY_REQUIRED'; END IF;
 body:=jsonb_build_object('profile','crest.period-close-physical-counts.v1','businessId',business,'periodId',requested_period,
  'periodGeneration',expected_generation::text,'sourceSha256',inventory->>'sourceSha256','rows',rows,'latestInventoryComplete',true,'lockPerformed',false,'completeBooks',false);
 IF octet_length(body::text)>16777216 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='PERIOD_CLOSE_COUNT_CAPACITY_REQUIRED'; END IF;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 RETURN body;
END $read$;
RESET ROLE;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_period_close_physical_counts_v157(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint) FROM PUBLIC;

SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.read_fictional_period_close_physical_count_history_v157(
 credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,requested_period uuid,expected_generation bigint,
 requested_account uuid,before_revision bigint,page_size integer
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $history$
DECLARE inventory jsonb;rows jsonb;body jsonb;more boolean;latest bigint;
BEGIN
 IF requested_account IS NULL OR page_size IS NULL OR page_size NOT BETWEEN 1 AND 50 OR(before_revision IS NOT NULL AND before_revision<1) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='PERIOD_CLOSE_COUNT_REVIEW_REQUIRED'; END IF;
 inventory:=crest_commands.read_fictional_period_close_balance_controls_v5($1,$2,$3,$4,$5,$6,$7,$8,$9,$10);
 IF NOT EXISTS(SELECT FROM jsonb_array_elements(inventory->'rows') a WHERE a->>'accountId'=requested_account::text AND a->>'controlKind' IN('cash','checks')) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='PERIOD_CLOSE_COUNT_SCOPE_REQUIRED'; END IF;
 SELECT coalesce(max(c.revision),0) INTO latest FROM crest.period_close_physical_counts c WHERE(c.business_id,c.period_id,c.account_id)=(business,requested_period,requested_account);
 WITH selected AS(SELECT c.* FROM crest.period_close_physical_counts c WHERE(c.business_id,c.period_id,c.account_id)=(business,requested_period,requested_account)
  AND(before_revision IS NULL OR c.revision<before_revision) ORDER BY c.revision DESC LIMIT page_size)
 SELECT coalesce(jsonb_agg(crest_private.period_close_physical_count_view(c::crest.period_close_physical_counts,inventory) ORDER BY c.revision DESC),'[]'::jsonb) INTO rows FROM selected c;
 SELECT EXISTS(SELECT FROM crest.period_close_physical_counts c WHERE(c.business_id,c.period_id,c.account_id)=(business,requested_period,requested_account)
  AND c.revision<coalesce((rows->-1->'receipt'->>'revision')::bigint,0)) INTO more;
 body:=jsonb_build_object('profile','crest.period-close-physical-count-history.v1','businessId',business,'periodId',requested_period,'periodGeneration',expected_generation::text,
  'accountId',requested_account,'sourceSha256',inventory->>'sourceSha256','latestRevision',latest::text,'beforeRevision',before_revision::text,
  'pageSize',page_size,'rows',rows,'hasMore',more,'lockPerformed',false,'completeBooks',false);
 IF octet_length(body::text)>16777216 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='PERIOD_CLOSE_COUNT_CAPACITY_REQUIRED'; END IF;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 RETURN body;
END $history$;
RESET ROLE;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_period_close_physical_count_history_v157(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint,uuid,bigint,integer) FROM PUBLIC;

SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.save_fictional_period_close_work_review_v157(
 credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,
 epoch uuid,operation uuid,body jsonb
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $save$
DECLARE digest text;claimed uuid;existing crest_private.operations;workflow jsonb;item jsonb;prior jsonb;sequence bigint;receipt jsonb;audit_id uuid:=gen_random_uuid();recorded timestamptz;auth jsonb;
BEGIN
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 IF operation IS NULL OR jsonb_typeof(body) IS DISTINCT FROM 'object' OR octet_length(body::text)>16384
  OR NOT body?&ARRAY['periodId','periodGeneration','workflowSha256','itemKind','itemId','decision','reason','evidence','expectedPreviousOperationId']
  OR body-ARRAY['periodId','periodGeneration','workflowSha256','itemKind','itemId','decision','reason','evidence','expectedPreviousOperationId']<>'{}'
  OR jsonb_typeof(body->'periodId') IS DISTINCT FROM 'string' OR jsonb_typeof(body->'itemId') IS DISTINCT FROM 'string'
  OR (body->>'periodId')!~'^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$' OR (body->>'itemId')!~'^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$'
  OR jsonb_typeof(body->'periodGeneration') IS DISTINCT FROM 'string' OR (body->>'periodGeneration')!~'^(0|[1-9][0-9]{0,18})$' OR (body->>'periodGeneration')::numeric>9223372036854775806
  OR jsonb_typeof(body->'workflowSha256') IS DISTINCT FROM 'string' OR (body->>'workflowSha256')!~'^[a-f0-9]{64}$'
  OR body->>'itemKind' IS NULL OR body->>'itemKind' NOT IN('pending_draft','unbilled_work','balance_account') OR body->>'decision' IS NULL OR body->>'decision' NOT IN('reviewed','disclose_for_qualified_close','verified','needs_review') OR (CASE WHEN body->>'itemKind'='balance_account' THEN body->>'decision' NOT IN('verified','needs_review') ELSE body->>'decision' NOT IN('reviewed','disclose_for_qualified_close') END)
  OR crest_private.opening_worksheet_note(body->'reason') IS NOT TRUE OR crest_private.opening_worksheet_document(body->'evidence') IS NOT TRUE
  OR(body->'expectedPreviousOperationId'<>'null'::jsonb AND(jsonb_typeof(body->'expectedPreviousOperationId') IS DISTINCT FROM 'string' OR (body->>'expectedPreviousOperationId')!~'^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$'))
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CLOSE_WORK_REVIEW_REQUIRED';END IF;
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id',operation::text,true);
 digest:=encode(sha256(convert_to(jsonb_build_array('finance.close_work_review.save',1,business,actor,epoch,body)::text,'UTF8')),'hex');
 INSERT INTO crest_private.operations(business_id,operation_id,actor_id,command_type,schema_version,recovery_epoch,payload_hash,created_by,origin)
 VALUES(business,operation,actor,'finance.close_work_review.save',1,epoch,digest,actor,'manual') ON CONFLICT(business_id,operation_id) DO NOTHING RETURNING id INTO claimed;
 IF claimed IS NULL THEN
  SELECT * INTO existing FROM crest_private.operations o WHERE(o.business_id,o.operation_id,o.actor_id)=(business,operation,actor) AND o.command_type='finance.close_work_review.save' AND o.state='committed';
  IF NOT FOUND OR(existing.recovery_epoch,existing.payload_hash) IS DISTINCT FROM(epoch,digest) THEN RETURN jsonb_build_object('state','conflict','reason','operation');END IF;
  PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);RETURN jsonb_build_object('state','committed','receipt',existing.result);
 END IF;
 PERFORM f.id FROM crest_private.finance_controls f WHERE f.business_id=business FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_NOT_READY';END IF;
 IF body->>'itemKind'='balance_account' THEN workflow:=crest_commands.read_fictional_period_close_balance_controls_v5($1,$2,$3,$4,$5,$6,$7,$8,(body->>'periodId')::uuid,(body->>'periodGeneration')::bigint);ELSE workflow:=crest_commands.read_fictional_period_close_workflow_inventory($1,$2,$3,$4,$5,$6,$7,$8,(body->>'periodId')::uuid,(body->>'periodGeneration')::bigint);END IF;
 auth:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 -- Source readers clear their operation scope; restore this pending claim before its audit.
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id',operation::text,true);
 IF workflow->>'periodState'<>'open' OR (workflow->>'startsOn')::date>(clock_timestamp() AT TIME ZONE(auth->>'timezone'))::date OR workflow->>'sourceSha256' IS DISTINCT FROM body->>'workflowSha256'
 THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='CLOSE_WORK_SOURCE_CONFLICT';END IF;
 IF body->>'itemKind'='balance_account' THEN SELECT jsonb_build_object('accountId',value->>'accountId','code',value->>'code','name',value->>'name','accountType',value->>'accountType','normalSide',value->>'normalSide','controlKind',value->'controlKind','reportRole',value->>'reportRole','requirement',value->>'requirement','bookCents',value->>'bookCents','sourceState',value->>'sourceState','asOfOn',workflow->>'asOfOn') INTO item FROM jsonb_array_elements(workflow->'rows') WHERE value->>'accountId'=body->>'itemId' AND value->>'requirement' IN('debt_and_other_liabilities','tax_classification','assets_and_prepaids','transit');ELSE SELECT value INTO item FROM jsonb_array_elements(workflow->(CASE WHEN body->>'itemKind'='pending_draft' THEN 'pendingDrafts' ELSE 'unbilledWork' END)) WHERE value->>(CASE WHEN body->>'itemKind'='pending_draft' THEN 'draftRevisionId' ELSE 'outcomeId' END)=body->>'itemId';END IF;
 IF body->>'itemKind'='balance_account' AND body->>'decision'='verified' AND item->>'sourceState' NOT IN('matched','kernel_verified') THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLOSE_BALANCE_CONTROL_REQUIRED';END IF;
 IF item IS NULL THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='CLOSE_WORK_ITEM_REQUIRED';END IF;
 IF body->>'itemKind'='unbilled_work' THEN item:=(item-'pendingDraftIds')||jsonb_build_object('pendingDraftCount',jsonb_array_length(item->'pendingDraftIds')::text);END IF;
 SELECT o.result INTO prior FROM crest_private.operations o WHERE o.business_id=business AND o.command_type='finance.close_work_review.save' AND o.state='committed'
  AND(o.result->>'periodId',o.result->>'itemKind',o.result->>'itemId')=(body->>'periodId',body->>'itemKind',body->>'itemId') ORDER BY(o.result->>'reviewSequence')::bigint DESC LIMIT 1;
 IF prior->>'operationId' IS DISTINCT FROM body->>'expectedPreviousOperationId' THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='CLOSE_WORK_REVIEW_CONFLICT';END IF;
 sequence:=coalesce((prior->>'reviewSequence')::bigint,0)+1;recorded:=clock_timestamp();
 receipt:=jsonb_build_object('schemaVersion',1,'businessId',business,'operationId',operation,'recoveryEpoch',epoch,'periodId',body->>'periodId','periodGeneration',body->>'periodGeneration',
  'startsOn',workflow->>'startsOn','throughOn',workflow->>'throughOn','timeZone',workflow->>'timeZone','itemKind',body->>'itemKind','itemId',body->>'itemId','reviewSequence',sequence::text,'previousOperationId',body->'expectedPreviousOperationId','workflowSha256',body->>'workflowSha256','decision',body->>'decision',
  'item',item,'evidence',body->'evidence','reason',body->>'reason','auditEventId',audit_id,'recordedBy',actor,'recordedAt',to_char(recorded AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'));
 IF octet_length(receipt::text)>32768 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='CLOSE_WORK_REVIEW_CAPACITY_REQUIRED';END IF;
 INSERT INTO crest_private.audit_events(id,business_id,operation_id,actor_id,created_by,entity_kind,entity_id,entity_version,action,reason,delta,origin)
 VALUES(audit_id,business,operation,actor,actor,'operations',claimed,1,'review',body->>'reason',jsonb_build_object('schemaVersion',1,'before',NULL,'after',receipt),'manual');
 UPDATE crest_private.operations SET state='committed',result_schema_version=1,result=receipt WHERE(business_id,operation_id)=(business,operation);
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 RETURN jsonb_build_object('state','committed','receipt',receipt);
END $save$;
RESET ROLE;
REVOKE ALL ON FUNCTION crest_commands.save_fictional_period_close_work_review_v157(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,jsonb) FROM PUBLIC;

SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.read_fictional_period_close_work_review_history_v157(
 credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,
 period uuid,generation bigint,kind text,item uuid,before_sequence bigint
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $history$
DECLARE workflow jsonb;current_item jsonb;latest bigint;head uuid;rows jsonb;more boolean;cursor bigint;result jsonb;
BEGIN
 IF item IS NULL OR kind IS NULL OR kind NOT IN('pending_draft','unbilled_work','balance_account') OR(before_sequence IS NOT NULL AND before_sequence<1) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CLOSE_WORK_HISTORY_REQUIRED';END IF;
 IF kind='balance_account' THEN workflow:=crest_commands.read_fictional_period_close_balance_controls_v5($1,$2,$3,$4,$5,$6,$7,$8,$9,$10);ELSE workflow:=crest_commands.read_fictional_period_close_workflow_inventory($1,$2,$3,$4,$5,$6,$7,$8,$9,$10);END IF;
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id','',true);
 IF kind='balance_account' THEN SELECT jsonb_build_object('accountId',value->>'accountId','code',value->>'code','name',value->>'name','accountType',value->>'accountType','normalSide',value->>'normalSide','controlKind',value->'controlKind','reportRole',value->>'reportRole','requirement',value->>'requirement','bookCents',value->>'bookCents','sourceState',value->>'sourceState','asOfOn',workflow->>'asOfOn') INTO current_item FROM jsonb_array_elements(workflow->'rows') WHERE value->>'accountId'=item::text AND value->>'requirement' IN('debt_and_other_liabilities','tax_classification','assets_and_prepaids','transit');ELSE SELECT value INTO current_item FROM jsonb_array_elements(workflow->(CASE WHEN kind='pending_draft' THEN 'pendingDrafts' ELSE 'unbilledWork' END)) WHERE value->>(CASE WHEN kind='pending_draft' THEN 'draftRevisionId' ELSE 'outcomeId' END)=item::text;END IF;
 IF kind='unbilled_work' AND current_item IS NOT NULL THEN current_item:=(current_item-'pendingDraftIds')||jsonb_build_object('pendingDraftCount',jsonb_array_length(current_item->'pendingDraftIds')::text);END IF;
 SELECT(o.result->>'reviewSequence')::bigint,o.operation_id INTO latest,head FROM crest_private.operations o WHERE o.business_id=business AND o.command_type='finance.close_work_review.save' AND o.state='committed'
  AND(o.result->>'periodId',o.result->>'itemKind',o.result->>'itemId')=(period::text,kind,item::text) ORDER BY(o.result->>'reviewSequence')::bigint DESC LIMIT 1;
 IF before_sequence IS NOT NULL AND(before_sequence>coalesce(latest,0) OR NOT EXISTS(SELECT FROM crest_private.operations o WHERE o.business_id=business AND o.command_type='finance.close_work_review.save' AND o.state='committed' AND(o.result->>'periodId',o.result->>'itemKind',o.result->>'itemId',o.result->>'reviewSequence')=(period::text,kind,item::text,before_sequence::text))) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CLOSE_WORK_HISTORY_REQUIRED';END IF;
 WITH selected AS MATERIALIZED(SELECT o.result FROM crest_private.operations o WHERE o.business_id=business AND o.command_type='finance.close_work_review.save' AND o.state='committed' AND(o.result->>'periodId',o.result->>'itemKind',o.result->>'itemId')=(period::text,kind,item::text) AND(before_sequence IS NULL OR(o.result->>'reviewSequence')::bigint<before_sequence) ORDER BY(o.result->>'reviewSequence')::bigint DESC LIMIT 26),
 listed AS MATERIALIZED(SELECT s.* FROM selected s ORDER BY(s.result->>'reviewSequence')::bigint DESC LIMIT 25)
 SELECT coalesce(jsonb_agg(jsonb_build_object('receipt',l.result,'sourceCurrent',current_item IS NOT NULL AND l.result->>'reviewSequence'=latest::text AND l.result->>'periodGeneration'=generation::text AND l.result->>'workflowSha256'=workflow->>'sourceSha256' AND l.result->'item'=current_item) ORDER BY(l.result->>'reviewSequence')::bigint DESC),'[]'::jsonb),
 (SELECT count(*)>25 FROM selected),min((l.result->>'reviewSequence')::bigint) INTO rows,more,cursor FROM listed l;
 result:=jsonb_build_object('schemaVersion',1,'businessId',business,'periodId',period,'periodGeneration',generation::text,'workflowSha256',workflow->>'sourceSha256','itemKind',kind,'itemId',item,'latestSequence',coalesce(latest,0)::text,'headOperationId',head,'currentItem',current_item,'rows',rows,'nextBeforeSequence',CASE WHEN more THEN cursor::text END,'completeExceptionInventory',false,'lockAuthorized',false);
 IF octet_length(result::text)>2097152 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='CLOSE_WORK_HISTORY_CAPACITY_REQUIRED';END IF;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);RETURN result;
END $history$;
RESET ROLE;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_period_close_work_review_history_v157(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint,text,uuid,bigint) FROM PUBLIC;

SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.read_fictional_period_close_balance_reviews_v157(
 credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,
 period uuid,generation bigint
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $inventory$
DECLARE inventory jsonb;rows jsonb;body jsonb;
BEGIN
 inventory:=crest_commands.read_fictional_period_close_balance_controls_v5($1,$2,$3,$4,$5,$6,$7,$8,$9,$10);
 WITH items AS MATERIALIZED(
  SELECT value->>'accountId' AS id,jsonb_build_object('accountId',value->>'accountId','code',value->>'code','name',value->>'name','accountType',value->>'accountType','normalSide',value->>'normalSide','controlKind',value->'controlKind','reportRole',value->>'reportRole','requirement',value->>'requirement','bookCents',value->>'bookCents','sourceState',value->>'sourceState','asOfOn',inventory->>'asOfOn') AS snapshot
  FROM jsonb_array_elements(inventory->'rows') WHERE value->>'requirement' IN('debt_and_other_liabilities','tax_classification','assets_and_prepaids','transit')
 ),latest AS MATERIALIZED(
  SELECT DISTINCT ON(o.result->>'itemId')o.operation_id,o.result AS receipt FROM crest_private.operations o
  WHERE o.business_id=business AND o.command_type='finance.close_work_review.save' AND o.state='committed' AND o.result->>'periodId'=period::text AND o.result->>'itemKind'='balance_account'
  ORDER BY o.result->>'itemId',(o.result->>'reviewSequence')::bigint DESC
 ),joined AS MATERIALIZED(
  SELECT i.id,l.operation_id,l.receipt,i.snapshot,coalesce(l.operation_id IS NOT NULL AND l.receipt->>'operationId'=l.operation_id::text AND l.receipt->>'businessId'=business::text
   AND l.receipt->>'periodGeneration'=generation::text AND l.receipt->>'workflowSha256'=inventory->>'sourceSha256' AND l.receipt->'item'=i.snapshot,false) AS current_source FROM items i LEFT JOIN latest l ON l.receipt->>'itemId'=i.id
 ) SELECT coalesce(jsonb_agg(jsonb_build_object('accountId',j.id,'reviewOperationId',j.operation_id,'reviewSequence',coalesce(j.receipt->>'reviewSequence','0'),'decision',j.receipt->>'decision',
  'sourceCurrent',j.current_source,'verified',j.current_source AND j.receipt->>'decision'='verified' AND j.snapshot->>'sourceState' IN('matched','kernel_verified')) ORDER BY j.id),'[]'::jsonb) INTO rows FROM joined j;
 body:=jsonb_build_object('schemaVersion',1,'businessId',business,'periodId',period,'periodGeneration',generation::text,'balanceSourceSha256',inventory->>'sourceSha256','rows',rows,'completeExceptionInventory',false,'lockAuthorized',false);
 IF octet_length(body::text)>1048576 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='CLOSE_BALANCE_REVIEW_CAPACITY_REQUIRED';END IF;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 RETURN body||jsonb_build_object('sourceSha256',encode(sha256(convert_to(body::text,'UTF8')),'hex'));
END $inventory$;
RESET ROLE;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_period_close_balance_reviews_v157(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint) FROM PUBLIC;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;

REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;

-- Explicit actual-funded origin mapping and held v2 owner directory.
SET LOCAL ROLE crest_schema_owner;
DO $baseline$ DECLARE pin jsonb;BEGIN
 FOR pin IN SELECT value FROM jsonb_array_elements('[{"signature":"crest_private.owner_contribution_original_mapping(uuid,uuid)","owner":"crest_finance_integrity_owner","definer":false,"sha256":"aad691b769ee157fdc9d034e0b2cddabad433c2c5acd4448aa515985c6570645"},{"signature":"crest_private.owner_money_directory(uuid,text,date,uuid)","owner":"crest_finance_integrity_owner","definer":true,"sha256":"9d9a41f86fac16c5ff0375bc8548435ed96a7877bc0df0c11eaad791eb9da3c2"},{"signature":"crest_private.owner_money_history(uuid,text,uuid,date,bigint,bigint)","owner":"crest_finance_integrity_owner","definer":true,"sha256":"f1273725cd9b72ac1630e3a2fd54e03ddb02d0c795d97d7eb384a8a9fd6be75a"}]'::jsonb) LOOP
 IF NOT EXISTS(SELECT FROM pg_proc WHERE oid=to_regprocedure(pin->>'signature') AND proowner=(pin->>'owner')::regrole AND prosecdef=(pin->>'definer')::boolean AND encode(sha256(convert_to(replace(prosrc,E'\r\n',E'\n'),'UTF8')),'hex')=pin->>'sha256') THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_ACTUAL_RETURN_WORKSPACE_BASELINE_REQUIRED';END IF;
 END LOOP;
END $baseline$;
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE OR REPLACE FUNCTION crest_private.owner_contribution_original_mapping(business uuid,lot uuid) RETURNS uuid LANGUAGE sql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on AS $mapping$
 SELECT CASE WHEN l.source_funding_split_id IS NOT NULL THEN f.mapping_id WHEN l.source_actual_return_id IS NOT NULL THEN actual.contribution_mapping_id ELSE c.contribution_mapping_id END
 FROM crest.owner_contribution_lots l LEFT JOIN crest.owner_funding_splits f ON(f.business_id,f.id)=(l.business_id,l.source_funding_split_id)
 LEFT JOIN crest.owner_funding_corrections c ON(c.business_id,c.id)=(l.business_id,l.source_correction_id)
 LEFT JOIN crest.owner_actual_capital_returns actual ON(actual.business_id,actual.id)=(l.business_id,l.source_actual_return_id)
 WHERE(l.business_id,l.id)=(business,lot) AND((f.personal_kind,f.event_id,f.owner_actor_id,f.account_id,f.personal_cents)=('contribution'::text,l.event_id,l.owner_actor_id,l.account_id,l.cents)
 OR(c.kind,c.result_contribution_id,c.owner_actor_id,c.contribution_account_id,c.new_contribution_cents)=('obligation_to_contribution'::text,l.id,l.owner_actor_id,l.account_id,l.cents) AND EXISTS(SELECT FROM crest.financial_events e WHERE(e.business_id,e.id,e.owner_funding_correction_id)=(l.business_id,l.event_id,c.id))
 OR(actual.contribution_lot_id,actual.owner_actor_id,actual.contribution_account_id,actual.cents)=(l.id,l.owner_actor_id,l.account_id,l.cents) AND l.source_funding_split_id IS NULL AND l.source_correction_id IS NULL AND EXISTS(SELECT FROM crest.financial_events e WHERE(e.business_id,e.id,e.owner_actual_capital_return_id,e.template,e.template_version)=(l.business_id,l.event_id,actual.id,'P21'::text,5)));
$mapping$;
CREATE OR REPLACE FUNCTION crest_private.owner_money_directory(business uuid,root_kind text,through_on date,after_id uuid)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $directory$
DECLARE listed jsonb;result jsonb;more boolean;cursor uuid;summary jsonb;row record;available jsonb;items jsonb:='[]'::jsonb;n integer:=0;
BEGIN
 IF EXISTS(SELECT FROM crest.owner_actual_capital_returns actual WHERE actual.business_id=business) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_ACTUAL_RETURN_DIRECTORY_VOCABULARY_REQUIRED';END IF;
 IF business IS DISTINCT FROM nullif(current_setting('crest.business_id',true),'')::uuid OR root_kind IS NULL OR root_kind NOT IN('contribution','obligation','custody') THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_MONEY_SCOPE_REQUIRED';END IF;
 PERFORM crest_private.verify_owner_custody_sources(business);
 PERFORM crest_private.verify_owner_contribution_movements(business);
 PERFORM crest_private.verify_owner_obligation_capacity(business);
 FOR row IN
  WITH roots AS(
   SELECT c.id,c.owner_actor_id,c.account_id,c.cents,c.event_id,CASE WHEN c.source_correction_id IS NULL THEN 'owner_paid_expense' ELSE 'funding_correction' END AS source_kind,c.source_funding_split_id AS funding_id,c.source_correction_id AS correction_id,NULL::uuid AS channel_id,NULL::uuid AS opening_component_id FROM crest.owner_contribution_lots c WHERE root_kind='contribution' AND c.business_id=business
   UNION ALL SELECT o.id,o.owner_actor_id,o.account_id,o.cents,o.event_id,CASE WHEN o.source_opening_component_id IS NOT NULL THEN 'approved_opening' WHEN o.source_correction_id IS NOT NULL THEN 'funding_correction' ELSE 'owner_paid_expense' END,o.source_funding_split_id,o.source_correction_id,NULL::uuid,o.source_opening_component_id FROM crest.owner_obligations o WHERE root_kind='obligation' AND o.business_id=business
   UNION ALL SELECT l.id,m.owner_actor_id,m.account_id,l.cents,m.event_id,CASE WHEN m.cause='opening' THEN 'approved_opening' ELSE 'customer_receipt' END,NULL::uuid,NULL::uuid,m.channel_id,m.opening_component_id FROM crest.owner_custody_lots l JOIN crest.owner_custody_movements m ON(m.business_id,m.id)=(l.business_id,l.movement_id) WHERE root_kind='custody' AND l.business_id=business
  ) SELECT r.*,e.effective_on,a.code,v.name FROM roots r JOIN crest.financial_events e ON(e.business_id,e.id)=(business,r.event_id) JOIN crest.accounts a ON(a.business_id,a.id)=(business,r.account_id) JOIN LATERAL(SELECT v.name FROM crest.account_versions v WHERE(v.business_id,v.account_id)=(a.business_id,a.id) ORDER BY v.version DESC LIMIT 1)v ON true WHERE e.effective_on<=through_on AND(after_id IS NULL OR r.id>after_id) ORDER BY r.id LIMIT 51
 LOOP
  n:=n+1;IF n=51 THEN EXIT;END IF;
  PERFORM crest_private.verify_finance_event_posting(business,row.event_id);
  available:=crest_private.owner_money_available(business,root_kind,row.id,through_on);
  items:=items||jsonb_build_array(jsonb_build_object('id',row.id,'ownerId',row.owner_actor_id,'accountId',row.account_id,'accountCode',row.code,'accountName',row.name,'originalCents',row.cents::text,'availableCents',available->>'availableCents','slices',available->'slices','effectiveOn',row.effective_on,'eventId',row.event_id,'sourceKind',row.source_kind,'fundingId',row.funding_id,'correctionId',row.correction_id,'channelId',row.channel_id,'openingComponentId',row.opening_component_id));cursor:=row.id;
 END LOOP;
 SELECT jsonb_build_object('contributionCents',coalesce(sum(CASE WHEN a.code='3100' THEN l.credit_cents::numeric-l.debit_cents ELSE 0 END),0)::text,'owedToOwnerCents',coalesce(sum(CASE WHEN a.code='2350' THEN l.credit_cents::numeric-l.debit_cents ELSE 0 END),0)::text,'businessCustodyCents',coalesce(sum(CASE WHEN a.control_kind='owner_custody' THEN l.debit_cents::numeric-l.credit_cents ELSE 0 END),0)::text) INTO summary
 FROM crest.journal_lines l JOIN crest.journal_entries j ON(j.business_id,j.id)=(l.business_id,l.entry_id) JOIN crest.financial_events e ON(e.business_id,e.id)=(j.business_id,j.event_id) JOIN crest.accounts a ON(a.business_id,a.id)=(l.business_id,l.account_id) WHERE l.business_id=business AND e.effective_on<=through_on;
 result:=jsonb_build_object('schemaVersion',1,'businessId',business,'actualOn',through_on,'kind',root_kind,'financeSequence',(SELECT coalesce(max(g.commit_sequence),0)::text FROM crest.atomic_finance_groups g WHERE g.business_id=business),'summary',summary,'rows',items,'nextCursor',CASE WHEN n=51 THEN cursor END,'completeBooks',false);
 IF octet_length(result::text)>1048576 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='OWNER_MONEY_DIRECTORY_CAPACITY_REQUIRED';END IF;RETURN result;
END $directory$;
CREATE OR REPLACE FUNCTION crest_private.owner_money_history(business uuid,root_kind text,root_id uuid,through_on date,before_commit bigint,before_event bigint)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $history$
DECLARE available jsonb;original bigint;items jsonb:='[]'::jsonb;item record;n integer:=0;cursor_commit bigint;cursor_event bigint;result jsonb;
BEGIN
 IF business IS DISTINCT FROM nullif(current_setting('crest.business_id',true),'')::uuid OR root_kind IS NULL OR root_kind NOT IN('contribution','obligation','custody') OR root_id IS NULL OR through_on IS NULL OR(before_commit IS NULL) IS DISTINCT FROM(before_event IS NULL) OR before_commit<1 OR before_event<1 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_MONEY_HISTORY_SCOPE_REQUIRED';END IF;
 IF EXISTS(SELECT FROM crest.owner_actual_capital_returns actual WHERE actual.business_id=business) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_ACTUAL_RETURN_HISTORY_VOCABULARY_REQUIRED';END IF;
 PERFORM crest_private.verify_owner_custody_sources(business);PERFORM crest_private.verify_owner_contribution_movements(business);PERFORM crest_private.verify_owner_obligation_capacity(business);
 available:=crest_private.owner_money_available(business,root_kind,root_id,through_on);
 SELECT r.cents INTO STRICT original FROM(
  SELECT c.cents FROM crest.owner_contribution_lots c WHERE root_kind='contribution' AND(c.business_id,c.id)=(business,root_id)
  UNION ALL SELECT o.cents FROM crest.owner_obligations o WHERE root_kind='obligation' AND(o.business_id,o.id)=(business,root_id)
  UNION ALL SELECT l.cents FROM crest.owner_custody_lots l WHERE root_kind='custody' AND(l.business_id,l.id)=(business,root_id)
 )r;
 FOR item IN
  WITH uses AS(
   SELECT c.event_id,'origin'::text AS kind,'created'::text AS effect,c.cents FROM crest.owner_contribution_lots c WHERE root_kind='contribution' AND(c.business_id,c.id)=(business,root_id)
   UNION ALL SELECT o.event_id,'origin','created',o.cents FROM crest.owner_obligations o WHERE root_kind='obligation' AND(o.business_id,o.id)=(business,root_id)
   UNION ALL SELECT m.event_id,'origin','created',l.cents FROM crest.owner_custody_lots l JOIN crest.owner_custody_movements m ON(m.business_id,m.id)=(l.business_id,l.movement_id) WHERE root_kind='custody' AND(l.business_id,l.id)=(business,root_id)
   UNION ALL SELECT m.event_id,m.kind,CASE WHEN m.kind IN('conversion_restore','capital_return_restore') THEN 'restored' ELSE 'used' END,m.cents FROM crest.owner_contribution_movements m WHERE root_kind='contribution' AND(m.business_id,m.contribution_lot_id)=(business,root_id)
   UNION ALL SELECT x.event_id,x.kind,'used',x.cents FROM crest_private.owner_obligation_consumed_ranges(business) x WHERE root_kind='obligation' AND x.obligation_id=root_id
   UNION ALL SELECT m.event_id,m.kind,CASE WHEN m.kind='restore' THEN 'restored' ELSE 'used' END,m.cents FROM crest.owner_custody_range_movements m WHERE root_kind='custody' AND(m.business_id,m.lot_id)=(business,root_id)
  ),events AS(
   SELECT u.event_id,u.kind,u.effect,sum(u.cents::numeric)::bigint AS cents FROM uses u GROUP BY u.event_id,u.kind,u.effect
  ) SELECT x.*,e.effective_on,e.event_sequence,g.commit_sequence,g.created_at,g.created_by,
    coalesce(s.reason,c.reason,r.reason,f.reason) AS reason,coalesce(s.evidence,c.evidence,r.evidence,f.evidence) AS evidence,
    CASE WHEN r.id IS NOT NULL THEN 'capital_return_reversal' WHEN s.id IS NOT NULL THEN 'owner_settlement' WHEN c.id IS NOT NULL THEN 'funding_correction' WHEN e.posted_expense_id IS NOT NULL THEN 'expense' ELSE 'original' END AS source_kind,
    coalesce(r.id,s.id,c.id,e.posted_expense_id,e.id) AS source_id
  FROM events x JOIN crest.financial_events e ON(e.business_id,e.id)=(business,x.event_id) JOIN crest.atomic_finance_groups g ON(g.business_id,g.id)=(e.business_id,e.group_id)
  LEFT JOIN crest.owner_settlements s ON(s.business_id,s.id)=(e.business_id,e.owner_settlement_id)
  LEFT JOIN crest.owner_funding_corrections c ON(c.business_id,c.id)=(e.business_id,e.owner_funding_correction_id)
  LEFT JOIN crest.owner_capital_return_reversals r ON(r.business_id,r.id)=(e.business_id,e.owner_capital_return_reversal_id)
  LEFT JOIN crest.owner_funding_splits f ON(f.business_id,f.event_id)=(e.business_id,e.id)
  WHERE e.effective_on<=through_on AND(before_commit IS NULL OR(g.commit_sequence,e.event_sequence)<(before_commit,before_event)) ORDER BY g.commit_sequence DESC,e.event_sequence DESC LIMIT 51
 LOOP
  n:=n+1;IF n=51 THEN EXIT;END IF;
  PERFORM crest_private.verify_finance_event_posting(business,item.event_id);
  items:=items||jsonb_build_array(jsonb_build_object('eventId',item.event_id,'effectiveOn',item.effective_on,'commitSequence',item.commit_sequence::text,'eventSequence',item.event_sequence::text,'recordedAt',to_char(item.created_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),'actorId',item.created_by,'kind',item.kind,'effect',item.effect,'cents',item.cents::text,'sourceKind',item.source_kind,'sourceId',item.source_id,'reason',item.reason,'evidence',item.evidence));cursor_commit:=item.commit_sequence;cursor_event:=item.event_sequence;
 END LOOP;
 result:=jsonb_build_object('schemaVersion',1,'businessId',business,'rootId',root_id,'kind',root_kind,'actualOn',through_on,'originalCents',original::text,'availableCents',available->>'availableCents','financeSequence',(SELECT coalesce(max(g.commit_sequence),0)::text FROM crest.atomic_finance_groups g WHERE g.business_id=business),'rows',items,'nextCursor',CASE WHEN n=51 THEN jsonb_build_object('commitSequence',cursor_commit::text,'eventSequence',cursor_event::text) END,'completeBooks',false);
 IF octet_length(result::text)>1048576 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='OWNER_MONEY_HISTORY_CAPACITY_REQUIRED';END IF;RETURN result;
END $history$;
CREATE FUNCTION crest_private.owner_money_directory_v2(business uuid,root_kind text,through_on date,after_id uuid)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $directory$
DECLARE listed jsonb;result jsonb;more boolean;cursor uuid;summary jsonb;row record;available jsonb;items jsonb:='[]'::jsonb;n integer:=0;
BEGIN
 IF business IS DISTINCT FROM nullif(current_setting('crest.business_id',true),'')::uuid OR root_kind IS NULL OR root_kind NOT IN('contribution','obligation','custody') THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_MONEY_SCOPE_REQUIRED';END IF;
 PERFORM crest_private.verify_owner_custody_sources(business);
 PERFORM crest_private.verify_owner_contribution_movements(business);
 PERFORM crest_private.verify_owner_obligation_capacity(business);
 FOR row IN
  WITH roots AS(
   SELECT c.id,c.owner_actor_id,c.account_id,c.cents,c.event_id,CASE WHEN c.source_actual_return_id IS NOT NULL THEN 'actual_capital_return' WHEN c.source_correction_id IS NULL THEN 'owner_paid_expense' ELSE 'funding_correction' END AS source_kind,c.source_funding_split_id AS funding_id,c.source_correction_id AS correction_id,NULL::uuid AS channel_id,NULL::uuid AS opening_component_id,c.source_actual_return_id AS actual_return_id FROM crest.owner_contribution_lots c WHERE root_kind='contribution' AND c.business_id=business
   UNION ALL SELECT o.id,o.owner_actor_id,o.account_id,o.cents,o.event_id,CASE WHEN o.source_opening_component_id IS NOT NULL THEN 'approved_opening' WHEN o.source_correction_id IS NOT NULL THEN 'funding_correction' ELSE 'owner_paid_expense' END,o.source_funding_split_id,o.source_correction_id,NULL::uuid,o.source_opening_component_id,NULL::uuid FROM crest.owner_obligations o WHERE root_kind='obligation' AND o.business_id=business
   UNION ALL SELECT l.id,m.owner_actor_id,m.account_id,l.cents,m.event_id,CASE WHEN m.cause='contribution' THEN 'actual_capital_return' WHEN m.cause='opening' THEN 'approved_opening' ELSE 'customer_receipt' END,NULL::uuid,NULL::uuid,m.channel_id,m.opening_component_id,(SELECT actual.id FROM crest.owner_actual_capital_returns actual WHERE(actual.business_id,actual.custody_lot_id)=(l.business_id,l.id)) FROM crest.owner_custody_lots l JOIN crest.owner_custody_movements m ON(m.business_id,m.id)=(l.business_id,l.movement_id) WHERE root_kind='custody' AND l.business_id=business
  ) SELECT r.*,e.effective_on,a.code,v.name FROM roots r JOIN crest.financial_events e ON(e.business_id,e.id)=(business,r.event_id) JOIN crest.accounts a ON(a.business_id,a.id)=(business,r.account_id) JOIN LATERAL(SELECT v.name FROM crest.account_versions v WHERE(v.business_id,v.account_id)=(a.business_id,a.id) ORDER BY v.version DESC LIMIT 1)v ON true WHERE e.effective_on<=through_on AND(after_id IS NULL OR r.id>after_id) ORDER BY r.id LIMIT 51
 LOOP
  n:=n+1;IF n=51 THEN EXIT;END IF;
  PERFORM crest_private.verify_finance_event_posting(business,row.event_id);
  available:=crest_private.owner_money_available(business,root_kind,row.id,through_on);
  items:=items||jsonb_build_array(jsonb_build_object('id',row.id,'ownerId',row.owner_actor_id,'accountId',row.account_id,'accountCode',row.code,'accountName',row.name,'originalCents',row.cents::text,'availableCents',available->>'availableCents','slices',available->'slices','effectiveOn',row.effective_on,'eventId',row.event_id,'sourceKind',row.source_kind,'fundingId',row.funding_id,'correctionId',row.correction_id,'channelId',row.channel_id,'openingComponentId',row.opening_component_id,'actualReturnId',row.actual_return_id));cursor:=row.id;
 END LOOP;
 SELECT jsonb_build_object('contributionCents',coalesce(sum(CASE WHEN a.code='3100' THEN l.credit_cents::numeric-l.debit_cents ELSE 0 END),0)::text,'owedToOwnerCents',coalesce(sum(CASE WHEN a.code='2350' THEN l.credit_cents::numeric-l.debit_cents ELSE 0 END),0)::text,'businessCustodyCents',coalesce(sum(CASE WHEN a.control_kind='owner_custody' THEN l.debit_cents::numeric-l.credit_cents ELSE 0 END),0)::text) INTO summary
 FROM crest.journal_lines l JOIN crest.journal_entries j ON(j.business_id,j.id)=(l.business_id,l.entry_id) JOIN crest.financial_events e ON(e.business_id,e.id)=(j.business_id,j.event_id) JOIN crest.accounts a ON(a.business_id,a.id)=(l.business_id,l.account_id) WHERE l.business_id=business AND e.effective_on<=through_on;
 result:=jsonb_build_object('schemaVersion',2,'businessId',business,'actualOn',through_on,'kind',root_kind,'financeSequence',(SELECT coalesce(max(g.commit_sequence),0)::text FROM crest.atomic_finance_groups g WHERE g.business_id=business),'summary',summary,'rows',items,'nextCursor',CASE WHEN n=51 THEN cursor END,'completeBooks',false);
 IF octet_length(result::text)>1048576 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='OWNER_MONEY_DIRECTORY_CAPACITY_REQUIRED';END IF;RETURN result;
END $directory$;
REVOKE ALL ON FUNCTION crest_private.owner_money_directory_v2(uuid,text,date,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.owner_money_directory_v2(uuid,text,date,uuid) TO crest_finance_account_owner;
CREATE FUNCTION crest_private.owner_money_history_v2(business uuid,root_kind text,root_id uuid,through_on date,before_commit bigint,before_event bigint)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $history$
DECLARE available jsonb;original bigint;items jsonb:='[]'::jsonb;item record;n integer:=0;cursor_commit bigint;cursor_event bigint;result jsonb;
BEGIN
 IF business IS DISTINCT FROM nullif(current_setting('crest.business_id',true),'')::uuid OR root_kind IS NULL OR root_kind NOT IN('contribution','obligation','custody') OR root_id IS NULL OR through_on IS NULL OR(before_commit IS NULL) IS DISTINCT FROM(before_event IS NULL) OR before_commit<1 OR before_event<1 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_MONEY_HISTORY_SCOPE_REQUIRED';END IF;
 PERFORM crest_private.verify_owner_custody_sources(business);PERFORM crest_private.verify_owner_contribution_movements(business);PERFORM crest_private.verify_owner_obligation_capacity(business);
 available:=crest_private.owner_money_available(business,root_kind,root_id,through_on);
 SELECT r.cents INTO STRICT original FROM(
  SELECT c.cents FROM crest.owner_contribution_lots c WHERE root_kind='contribution' AND(c.business_id,c.id)=(business,root_id)
  UNION ALL SELECT o.cents FROM crest.owner_obligations o WHERE root_kind='obligation' AND(o.business_id,o.id)=(business,root_id)
  UNION ALL SELECT l.cents FROM crest.owner_custody_lots l WHERE root_kind='custody' AND(l.business_id,l.id)=(business,root_id)
 )r;
 FOR item IN
  WITH uses AS(
   SELECT c.event_id,'origin'::text AS kind,'created'::text AS effect,c.cents FROM crest.owner_contribution_lots c WHERE root_kind='contribution' AND(c.business_id,c.id)=(business,root_id)
   UNION ALL SELECT o.event_id,'origin','created',o.cents FROM crest.owner_obligations o WHERE root_kind='obligation' AND(o.business_id,o.id)=(business,root_id)
   UNION ALL SELECT m.event_id,'origin','created',l.cents FROM crest.owner_custody_lots l JOIN crest.owner_custody_movements m ON(m.business_id,m.id)=(l.business_id,l.movement_id) WHERE root_kind='custody' AND(l.business_id,l.id)=(business,root_id)
   UNION ALL SELECT m.event_id,m.kind,CASE WHEN m.kind IN('conversion_restore','capital_return_restore') THEN 'restored' ELSE 'used' END,m.cents FROM crest.owner_contribution_movements m WHERE root_kind='contribution' AND(m.business_id,m.contribution_lot_id)=(business,root_id)
   UNION ALL SELECT x.event_id,x.kind,'used',x.cents FROM crest_private.owner_obligation_consumed_ranges(business) x WHERE root_kind='obligation' AND x.obligation_id=root_id
   UNION ALL SELECT m.event_id,m.kind,CASE WHEN m.kind='restore' THEN 'restored' ELSE 'used' END,m.cents FROM crest.owner_custody_range_movements m WHERE root_kind='custody' AND(m.business_id,m.lot_id)=(business,root_id)
   UNION ALL SELECT received.id,'actual_return_received','new_contribution',selected.cents FROM crest_private.owner_actual_return_selections(business,'contribution') selected JOIN crest.owner_contribution_movements returned_part ON(returned_part.business_id,returned_part.id)=(business,selected.original_movement_id) JOIN crest.financial_events received ON(received.business_id,received.owner_actual_capital_return_id)=(business,selected.receipt_id) WHERE root_kind='contribution' AND returned_part.contribution_lot_id=root_id
   UNION ALL SELECT received.id,'actual_return_received','new_contribution',selected.cents FROM crest_private.owner_actual_return_selections(business,'custody') selected JOIN crest.owner_custody_range_movements returned_part ON(returned_part.business_id,returned_part.id)=(business,selected.original_movement_id) JOIN crest.financial_events received ON(received.business_id,received.owner_actual_capital_return_id)=(business,selected.receipt_id) WHERE root_kind='custody' AND returned_part.lot_id=root_id
  ),events AS(
   SELECT u.event_id,u.kind,u.effect,sum(u.cents::numeric)::bigint AS cents FROM uses u GROUP BY u.event_id,u.kind,u.effect
  ) SELECT x.*,e.effective_on,e.event_sequence,g.commit_sequence,g.created_at,g.created_by,
    coalesce(actual.reason,s.reason,c.reason,r.reason,f.reason) AS reason,coalesce(actual.evidence,s.evidence,c.evidence,r.evidence,f.evidence) AS evidence,
    CASE WHEN actual.id IS NOT NULL THEN 'actual_capital_return' WHEN r.id IS NOT NULL THEN 'capital_return_reversal' WHEN s.id IS NOT NULL THEN 'owner_settlement' WHEN c.id IS NOT NULL THEN 'funding_correction' WHEN e.posted_expense_id IS NOT NULL THEN 'expense' ELSE 'original' END AS source_kind,
    coalesce(actual.id,r.id,s.id,c.id,e.posted_expense_id,e.id) AS source_id,actual.original_settlement_id,actual.contribution_lot_id,actual.custody_lot_id
  FROM events x JOIN crest.financial_events e ON(e.business_id,e.id)=(business,x.event_id) JOIN crest.atomic_finance_groups g ON(g.business_id,g.id)=(e.business_id,e.group_id)
  LEFT JOIN crest.owner_actual_capital_returns actual ON(actual.business_id,actual.id)=(e.business_id,e.owner_actual_capital_return_id)
  LEFT JOIN crest.owner_settlements s ON(s.business_id,s.id)=(e.business_id,e.owner_settlement_id)
  LEFT JOIN crest.owner_funding_corrections c ON(c.business_id,c.id)=(e.business_id,e.owner_funding_correction_id)
  LEFT JOIN crest.owner_capital_return_reversals r ON(r.business_id,r.id)=(e.business_id,e.owner_capital_return_reversal_id)
  LEFT JOIN crest.owner_funding_splits f ON(f.business_id,f.event_id)=(e.business_id,e.id)
  WHERE e.effective_on<=through_on AND(before_commit IS NULL OR(g.commit_sequence,e.event_sequence)<(before_commit,before_event)) ORDER BY g.commit_sequence DESC,e.event_sequence DESC LIMIT 51
 LOOP
  n:=n+1;IF n=51 THEN EXIT;END IF;
  PERFORM crest_private.verify_finance_event_posting(business,item.event_id);
  items:=items||jsonb_build_array(jsonb_build_object('eventId',item.event_id,'effectiveOn',item.effective_on,'commitSequence',item.commit_sequence::text,'eventSequence',item.event_sequence::text,'recordedAt',to_char(item.created_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),'actorId',item.created_by,'kind',item.kind,'effect',item.effect,'cents',item.cents::text,'sourceKind',item.source_kind,'sourceId',item.source_id,'reason',item.reason,'evidence',item.evidence,'originalSettlementId',item.original_settlement_id,'contributionLotId',item.contribution_lot_id,'custodyLotId',item.custody_lot_id));cursor_commit:=item.commit_sequence;cursor_event:=item.event_sequence;
 END LOOP;
 result:=jsonb_build_object('schemaVersion',2,'businessId',business,'rootId',root_id,'kind',root_kind,'actualOn',through_on,'originalCents',original::text,'availableCents',available->>'availableCents','financeSequence',(SELECT coalesce(max(g.commit_sequence),0)::text FROM crest.atomic_finance_groups g WHERE g.business_id=business),'rows',items,'nextCursor',CASE WHEN n=51 THEN jsonb_build_object('commitSequence',cursor_commit::text,'eventSequence',cursor_event::text) END,'completeBooks',false);
 IF octet_length(result::text)>1048576 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='OWNER_MONEY_HISTORY_CAPACITY_REQUIRED';END IF;RETURN result;
END $history$;
REVOKE ALL ON FUNCTION crest_private.owner_money_history_v2(uuid,text,uuid,date,bigint,bigint) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.owner_money_history_v2(uuid,text,uuid,date,bigint,bigint) TO crest_finance_account_owner;
RESET ROLE;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.read_fictional_owner_money_directory_v2(credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,actual_date date,root_kind text,after_id uuid)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $read$
DECLARE auth jsonb;business_date date;result jsonb;
BEGIN
 auth:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);business_date:=(clock_timestamp() AT TIME ZONE(auth->>'timezone'))::date;
 actual_date:=coalesce(actual_date,business_date);
 IF NOT isfinite(actual_date) OR actual_date<DATE '1900-01-01' OR actual_date>business_date OR root_kind IS NULL OR root_kind NOT IN('contribution','obligation','custody') THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_MONEY_DATE_KIND_REQUIRED';END IF;
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id','',true);
 PERFORM f.id FROM crest_private.finance_controls f WHERE f.business_id=business FOR SHARE;IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_NOT_READY';END IF;
 result:=crest_private.owner_money_directory_v2(business,root_kind,actual_date,after_id)||jsonb_build_object('businessOn',business_date,'timeZone',auth->>'timezone');
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);RETURN result;
END $read$;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_owner_money_directory_v2(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,date,text,uuid) FROM PUBLIC;
CREATE FUNCTION crest_commands.read_fictional_owner_money_history_v2(credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,actual_date date,root_kind text,root_id uuid,before_commit bigint,before_event bigint)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $read$
DECLARE auth jsonb;business_date date;result jsonb;
BEGIN
 auth:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);business_date:=(clock_timestamp() AT TIME ZONE(auth->>'timezone'))::date;
 IF actual_date IS NULL OR NOT isfinite(actual_date) OR actual_date<DATE '1900-01-01' OR actual_date>business_date THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_MONEY_DATE_KIND_REQUIRED';END IF;
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id','',true);
 PERFORM f.id FROM crest_private.finance_controls f WHERE f.business_id=business FOR SHARE;IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_NOT_READY';END IF;
 result:=crest_private.owner_money_history_v2(business,root_kind,root_id,actual_date,before_commit,before_event);
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);RETURN result;
END $read$;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_owner_money_history_v2(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,date,text,uuid,bigint,bigint) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;

-- Exact held157 runtime permissions and distinct v29 export handoff. No installation or real-data activation.
GRANT CREATE ON SCHEMA crest_commands TO crest_command_owner;
SET LOCAL ROLE crest_command_owner;
CREATE FUNCTION crest_commands.record_posted_finance_export_access_v157(credential_hash bytea,expected_session uuid,expected_actor uuid,
 expected_issuer text,expected_subject uuid,expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,
 expected_epoch uuid,source_version integer,app_release text,observed_at text,manifest_digest text,archive_digest text,archive_bytes integer)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $handoff$
DECLARE operation uuid:=gen_random_uuid(); event uuid; scope jsonb; receipt jsonb; recorded timestamptz; observed timestamptz;
BEGIN
 IF expected_epoch IS NULL OR source_version IS NULL OR source_version<>157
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
 scope:=jsonb_build_object('profile','crest.posted-finance-source.v29','sourceSchemaVersion',source_version,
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
REVOKE ALL ON FUNCTION crest_commands.record_posted_finance_export_access_v157(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,integer,text,text,text,text,integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.record_posted_finance_export_access_v157(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,integer,text,text,text,text,integer) TO crest_web;

GRANT EXECUTE ON FUNCTION crest_commands.record_fictional_owner_actual_capital_return(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,jsonb) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.lookup_fictional_owner_actual_capital_return(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.retire_fictional_owner_actual_capital_return(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,text) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.read_fictional_trial_balance_v15(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,date) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.read_fictional_recorded_income_statement_v6(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,date,date) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.read_fictional_journal_v20(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,date,uuid,uuid,integer,text) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.read_fictional_receivable_aging_v157(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,date) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.read_fictional_customer_funds_v157(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,date) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.read_fictional_period_close_balance_controls_v5(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.save_fictional_period_close_physical_count_v157(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,bigint,jsonb) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.read_fictional_period_close_physical_counts_v157(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.read_fictional_period_close_physical_count_history_v157(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint,uuid,bigint,integer) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.save_fictional_period_close_work_review_v157(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,jsonb) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.read_fictional_period_close_work_review_history_v157(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint,text,uuid,bigint) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.read_fictional_period_close_balance_reviews_v157(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.read_fictional_owner_money_directory_v2(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,date,text,uuid) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.read_fictional_owner_money_history_v2(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,date,text,uuid,bigint,bigint) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.business_source_page_v15(uuid,text,text,text[],integer) TO crest_export;
GRANT EXECUTE ON FUNCTION crest_commands.record_posted_finance_export_access_v157(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,integer,text,text,text,text,integer) TO crest_web;

SET LOCAL ROLE crest_finance_integrity_owner;
REVOKE ALL ON FUNCTION crest_private.owner_actual_return_selections(uuid,text) FROM PUBLIC;
RESET ROLE;
SET LOCAL ROLE crest_finance_integrity_owner;
REVOKE ALL ON FUNCTION crest_private.owner_actual_return_resolved_ranges(uuid,text,uuid) FROM PUBLIC;
RESET ROLE;
SET LOCAL ROLE crest_finance_integrity_owner;
REVOKE ALL ON FUNCTION crest_private.verify_owner_actual_return_ranges(uuid) FROM PUBLIC;
RESET ROLE;
SET LOCAL ROLE crest_finance_integrity_owner;
REVOKE ALL ON FUNCTION crest_private.owner_actual_return_snapshot(crest.owner_actual_capital_returns) FROM PUBLIC;
RESET ROLE;
SET LOCAL ROLE crest_finance_integrity_owner;
REVOKE ALL ON FUNCTION crest_private.owner_actual_return_payload(crest.owner_actual_capital_returns,uuid) FROM PUBLIC;
RESET ROLE;
SET LOCAL ROLE crest_finance_integrity_owner;
REVOKE ALL ON FUNCTION crest_private.verify_owner_actual_capital_return(uuid,uuid) FROM PUBLIC;
RESET ROLE;
SET LOCAL ROLE crest_finance_integrity_owner;
REVOKE ALL ON FUNCTION crest_private.check_owner_actual_capital_return() FROM PUBLIC;
RESET ROLE;
SET LOCAL ROLE crest_finance_account_owner;
REVOKE ALL ON FUNCTION crest_private.validate_owner_actual_return_input(jsonb) FROM PUBLIC;
RESET ROLE;
SET LOCAL ROLE crest_finance_account_owner;
REVOKE ALL ON FUNCTION crest_commands.record_fictional_owner_actual_capital_return(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,jsonb) FROM PUBLIC;
RESET ROLE;
SET LOCAL ROLE crest_finance_account_owner;
REVOKE ALL ON FUNCTION crest_commands.lookup_fictional_owner_actual_capital_return(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid) FROM PUBLIC;
RESET ROLE;
SET LOCAL ROLE crest_finance_account_owner;
REVOKE ALL ON FUNCTION crest_commands.retire_fictional_owner_actual_capital_return(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,text) FROM PUBLIC;
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
REVOKE ALL ON FUNCTION crest_private.business_source_dictionary_v15() FROM PUBLIC;
RESET ROLE;
SET LOCAL ROLE crest_business_source_owner;
REVOKE ALL ON FUNCTION crest_commands.business_source_page_v15(uuid,text,text,text[],integer) FROM PUBLIC;
RESET ROLE;
SET LOCAL ROLE crest_finance_integrity_owner;
REVOKE ALL ON FUNCTION crest_private.verify_owner_actual_return_report_sources(uuid,date) FROM PUBLIC;
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
REVOKE ALL ON FUNCTION crest_private.owner_actual_return_report_context(uuid,date,text) FROM PUBLIC;
RESET ROLE;
SET LOCAL ROLE crest_finance_account_owner;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_trial_balance_v15(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,date) FROM PUBLIC;
RESET ROLE;
SET LOCAL ROLE crest_finance_account_owner;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_recorded_income_statement_v6(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,date,date) FROM PUBLIC;
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
REVOKE ALL ON FUNCTION crest_private.fictional_journal_body_v20(uuid,date,uuid,uuid,integer,text) FROM PUBLIC;
RESET ROLE;
SET LOCAL ROLE crest_finance_account_owner;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_journal_v20(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,date,uuid,uuid,integer,text) FROM PUBLIC;
RESET ROLE;
SET LOCAL ROLE crest_finance_account_owner;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_receivable_aging_v157(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,date) FROM PUBLIC;
RESET ROLE;
SET LOCAL ROLE crest_finance_account_owner;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_customer_funds_v157(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,date) FROM PUBLIC;
RESET ROLE;
SET LOCAL ROLE crest_finance_account_owner;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_period_close_balance_controls_v5(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint) FROM PUBLIC;
RESET ROLE;
SET LOCAL ROLE crest_finance_account_owner;
REVOKE ALL ON FUNCTION crest_commands.save_fictional_period_close_physical_count_v157(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,bigint,jsonb) FROM PUBLIC;
RESET ROLE;
SET LOCAL ROLE crest_finance_account_owner;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_period_close_physical_counts_v157(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint) FROM PUBLIC;
RESET ROLE;
SET LOCAL ROLE crest_finance_account_owner;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_period_close_physical_count_history_v157(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint,uuid,bigint,integer) FROM PUBLIC;
RESET ROLE;
SET LOCAL ROLE crest_finance_account_owner;
REVOKE ALL ON FUNCTION crest_commands.save_fictional_period_close_work_review_v157(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,jsonb) FROM PUBLIC;
RESET ROLE;
SET LOCAL ROLE crest_finance_account_owner;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_period_close_work_review_history_v157(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint,text,uuid,bigint) FROM PUBLIC;
RESET ROLE;
SET LOCAL ROLE crest_finance_account_owner;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_period_close_balance_reviews_v157(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint) FROM PUBLIC;
RESET ROLE;
SET LOCAL ROLE crest_finance_integrity_owner;
REVOKE ALL ON FUNCTION crest_private.owner_money_directory_v2(uuid,text,date,uuid) FROM PUBLIC;
RESET ROLE;
SET LOCAL ROLE crest_finance_account_owner;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_owner_money_directory_v2(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,date,text,uuid) FROM PUBLIC;
RESET ROLE;
SET LOCAL ROLE crest_finance_integrity_owner;
REVOKE ALL ON FUNCTION crest_private.owner_money_history_v2(uuid,text,uuid,date,bigint,bigint) FROM PUBLIC;
RESET ROLE;
SET LOCAL ROLE crest_finance_account_owner;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_owner_money_history_v2(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,date,text,uuid,bigint,bigint) FROM PUBLIC;
RESET ROLE;
SET LOCAL ROLE crest_command_owner;
REVOKE ALL ON FUNCTION crest_commands.record_posted_finance_export_access_v157(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,integer,text,text,text,text,integer) FROM PUBLIC;
RESET ROLE;
SET LOCAL ROLE crest_finance_integrity_owner;
GRANT EXECUTE ON FUNCTION crest_private.owner_actual_return_snapshot(crest.owner_actual_capital_returns),crest_private.verify_owner_actual_capital_return(uuid,uuid) TO crest_finance_account_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner,crest_finance_account_owner;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
