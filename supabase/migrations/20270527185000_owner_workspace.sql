-- Final167 normal runtime wrapper; accepted inner bytes preserved.
DO $crest_workspace167_ready$ BEGIN EXECUTE $crest_workspace167_ready_payload$
-- Atomic invoker block preserves migration and registry-history batch rollback under the pinned CLI pipeline.
DO $crest_workspace167_installer$ BEGIN
 EXECUTE $crest_workspace167_payload$
-- Complete owner workspace167 source/runtime/finance handoff; unregistered proposal.
-- Complete owner workspace167 release SQL candidate, not yet registered.
-- Owner workspace167 complete held release candidate; not registered or activated.
-- Original component bytes are preserved at manifest offsets.
RESET ROLE;
DO $workspace_base$ BEGIN
 IF (SELECT count(*) FROM supabase_migrations.schema_migrations)<>166 OR NOT EXISTS(SELECT FROM supabase_migrations.schema_migrations WHERE version='20270526185000' AND name='owner_custody_interval_history') OR to_regclass('crest.owner_custody_initial_reviews') IS NOT NULL OR to_regclass('crest.owner_external_evidence_order_heads') IS NOT NULL OR to_regclass('crest.accounting_period_reopenings') IS NOT NULL THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_WORKSPACE167_BASE_REQUIRED';END IF;
END $workspace_base$;

-- Next exact component: owner_custody_cutover167
-- Held167 cutover prerequisite for ACCOUNTING section12. No registry/runtime admission.
RESET ROLE;
DO $base$
BEGIN
 IF (SELECT count(*) FROM supabase_migrations.schema_migrations)<>166
 OR NOT EXISTS(SELECT FROM supabase_migrations.schema_migrations WHERE version='20270526185000' AND name='owner_custody_interval_history')
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_CUSTODY_CUTOVER_REGISTERED166_REQUIRED';END IF;
END $base$;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.owner_custody_sequence_boundary_data(business uuid,channel uuid,account uuid,on_date date,through_sequence bigint) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $boundary$
DECLARE book numeric;remaining numeric:=0;control numeric;origin record;used numeric;restored numeric;available numeric;lots jsonb:='[]';ranges jsonb;journal jsonb;lot_count integer:=0;range_count integer:=0;
BEGIN
 IF business IS NULL OR channel IS NULL OR account IS NULL OR on_date IS NULL OR through_sequence IS NULL OR through_sequence<1 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_CUSTODY_CUTOVER_BOUNDARY_REQUIRED';END IF;
 -- The registered verifier replays chronological consume/restore ranges and
 -- validates their origin, ownership, source and dated nonnegative capacity.
 PERFORM crest_private.verify_owner_custody_ranges(business);
 IF EXISTS(SELECT FROM crest.money_channel_versions v WHERE v.business_id=business AND v.account_id=account AND v.channel_id<>channel)
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_CUSTODY_INTERVAL_CONTROL_SCOPE_REQUIRED';END IF;
 SELECT coalesce(sum(CASE m.direction WHEN 'increase' THEN m.cents::numeric ELSE -m.cents::numeric END),0) INTO book
 FROM crest.owner_custody_movements m JOIN crest.financial_events e ON(e.business_id,e.id)=(m.business_id,m.event_id)
 JOIN crest.atomic_finance_groups g ON(g.business_id,g.id)=(e.business_id,e.group_id)
 WHERE m.business_id=business AND m.channel_id=channel AND m.account_id=account AND e.effective_on<=on_date AND g.commit_sequence<=through_sequence;
 FOR origin IN SELECT l.id,l.movement_id,l.cents,e.effective_on FROM crest.owner_custody_lots l
  JOIN crest.owner_custody_movements m ON(m.business_id,m.id)=(l.business_id,l.movement_id)
  JOIN crest.financial_events e ON(e.business_id,e.id)=(m.business_id,m.event_id)
  JOIN crest.atomic_finance_groups g ON(g.business_id,g.id)=(e.business_id,e.group_id)
  WHERE l.business_id=business AND m.channel_id=channel AND m.account_id=account AND e.effective_on<=on_date AND g.commit_sequence<=through_sequence ORDER BY l.id LIMIT 10001
 LOOP
  lot_count:=lot_count+1;IF lot_count>10000 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='OWNER_CUSTODY_INTERVAL_BOUNDARY_LIMIT';END IF;
  SELECT coalesce(sum(r.cents::numeric) FILTER(WHERE r.kind='consume'),0),coalesce(sum(r.cents::numeric) FILTER(WHERE r.kind='restore'),0),
   coalesce(jsonb_agg(to_jsonb(r)||jsonb_build_object('effectiveOn',e.effective_on) ORDER BY e.effective_on,g.commit_sequence,e.event_sequence,r.id),'[]'::jsonb)
  INTO used,restored,ranges FROM crest.owner_custody_range_movements r
  JOIN crest.financial_events e ON(e.business_id,e.id)=(r.business_id,r.event_id)
  JOIN crest.atomic_finance_groups g ON(g.business_id,g.id)=(e.business_id,e.group_id)
  WHERE(r.business_id,r.lot_id)=(business,origin.id) AND e.effective_on<=on_date AND g.commit_sequence<=through_sequence;
  range_count:=range_count+jsonb_array_length(ranges);IF range_count>20000 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='OWNER_CUSTODY_INTERVAL_BOUNDARY_LIMIT';END IF;
  available:=origin.cents::numeric-used+restored;
  IF available<0 OR available>origin.cents THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_CUSTODY_INTERVAL_RANGE_REVIEW_REQUIRED';END IF;
  remaining:=remaining+available;
  lots:=lots||jsonb_build_array(jsonb_build_object('lotId',origin.id,'movementId',origin.movement_id,'originalCents',origin.cents::text,'effectiveOn',origin.effective_on,'remainingCents',available::text,'ranges',ranges));
 END LOOP;
 SELECT coalesce(sum(l.debit_cents::numeric-l.credit_cents::numeric),0),
  coalesce(jsonb_agg(jsonb_build_object('id',l.id,'entryId',j.id,'eventId',e.id,'effectiveOn',e.effective_on,'debitCents',l.debit_cents::text,'creditCents',l.credit_cents::text,'custodyMovementId',l.custody_movement_id) ORDER BY e.effective_on,g.commit_sequence,e.event_sequence,l.id),'[]'::jsonb)
 INTO control,journal FROM crest.journal_lines l JOIN crest.journal_entries j ON(j.business_id,j.id)=(l.business_id,l.entry_id)
 JOIN crest.financial_events e ON(e.business_id,e.id)=(j.business_id,j.event_id)
 JOIN crest.atomic_finance_groups g ON(g.business_id,g.id)=(e.business_id,e.group_id)
 WHERE l.business_id=business AND l.account_id=account AND e.effective_on<=on_date AND g.commit_sequence<=through_sequence;
 IF octet_length(lots::text)>6291456 OR octet_length(journal::text)>6291456 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='OWNER_CUSTODY_INTERVAL_BOUNDARY_LIMIT';END IF;
 RETURN jsonb_build_object('on',on_date,'bookCents',book::text,'remainingLotCents',remaining::text,'controlBalanceCents',control::text,'lotCount',lot_count,'rangeCount',range_count,
  'lotSourceSha256',encode(sha256(convert_to(lots::text,'UTF8')),'hex'),'journalSourceSha256',encode(sha256(convert_to(journal::text,'UTF8')),'hex'),
  'lotsAndControlTie',book>=0 AND book=remaining AND book=control,'currentRangeHistoryVerified',true);
END $boundary$;
REVOKE ALL ON FUNCTION crest_private.owner_custody_sequence_boundary_data(uuid,uuid,uuid,date,bigint) FROM PUBLIC;
CREATE FUNCTION crest_private.owner_custody_cutover_boundary_data(business uuid,channel uuid) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $cutover$
DECLARE anchor record;selected crest.money_channel_versions;review jsonb;result jsonb;boundary jsonb;
BEGIN
 IF business IS NULL OR channel IS NULL THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_CUSTODY_CUTOVER_BOUNDARY_REQUIRED';END IF;
 SELECT c.*,a.source_material_sha256,a.plan_sha256,a.plan,g.commit_sequence INTO STRICT anchor
 FROM crest.opening_cutovers c JOIN crest.opening_journal_approvals a ON(a.business_id,a.id)=(c.business_id,c.approval_id)
 JOIN crest.financial_events e ON(e.business_id,e.id,e.group_id)=(c.business_id,c.event_id,c.group_id)
 JOIN crest.atomic_finance_groups g ON(g.business_id,g.id)=(e.business_id,e.group_id)
 WHERE c.business_id=business;
 PERFORM crest_private.verify_opening_posting(business,anchor.id);
 PERFORM crest_private.verify_owner_custody_sources(business);
 SELECT * INTO STRICT selected FROM crest.money_channel_versions v WHERE v.business_id=business AND v.channel_id=channel AND v.effective_from<=anchor.cutover_on ORDER BY v.effective_from DESC,v.version DESC LIMIT 1;
 IF selected.ownership_scope<>'mixed_personal' OR selected.kind NOT IN('bank','wallet') OR selected.owner_actor_id IS NULL
 OR EXISTS(SELECT FROM crest.money_channel_versions v WHERE v.business_id=business AND v.channel_id=channel AND (v.account_id,v.owner_actor_id,v.ownership_scope) IS DISTINCT FROM(selected.account_id,selected.owner_actor_id,selected.ownership_scope))
 OR NOT crest_private.opening_channel_approved(selected,anchor.cutover_on,anchor.time_zone)
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_CUSTODY_CUTOVER_SCOPE_REQUIRED';END IF;
 SELECT value INTO STRICT review FROM jsonb_array_elements(anchor.plan->'basis'->'reviews') WHERE value->>'accountId'=selected.account_id::text;
 IF review->>'state' IS NULL OR review->>'state' NOT IN('verified','verified_zero') THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_CUSTODY_INTERVAL_OPENING_REQUIRED';END IF;
 boundary:=crest_private.owner_custody_sequence_boundary_data(business,channel,selected.account_id,anchor.cutover_on,anchor.commit_sequence);
 IF (boundary->>'lotsAndControlTie')::boolean IS DISTINCT FROM true THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_CUSTODY_CUTOVER_CONTROL_REQUIRED';END IF;
 result:=jsonb_build_object('profile','crest.owner-custody-cutover-boundary.v1','businessId',business,'channelId',channel,'accountId',selected.account_id,'ownerId',selected.owner_actor_id,
 'kind','cutover_before_ordinary_activity','cutoverId',anchor.id,'approvalId',anchor.approval_id,'eventId',anchor.event_id,'openingCommitSequence',anchor.commit_sequence::text,
 'cutoverOn',anchor.cutover_on,'cutoverAt',anchor.cutover_at,'timeZone',anchor.time_zone,'openingSourceSha256',anchor.source_material_sha256,'openingPlanSha256',anchor.plan_sha256,'reviewState',review->>'state',
 'boundary',boundary,'openingPostingVerified',true,'sourceCompletenessVerified',false,'externalCoverageVerified',false,'closeAuthorized',false);
 RETURN result||jsonb_build_object('sourceSha256',encode(sha256(convert_to(result::text,'UTF8')),'hex'));
END $cutover$;
REVOKE ALL ON FUNCTION crest_private.owner_custody_cutover_boundary_data(uuid,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.owner_custody_cutover_boundary_data(uuid,uuid) TO crest_finance_account_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.read_fictional_owner_custody_cutover_boundary(
 credential_hash bytea,expected_session uuid,expected_actor uuid,expected_issuer text,expected_subject uuid,expected_provider_session uuid,provider_valid_until timestamptz,uuid_business uuid,requested_channel uuid
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $read$
DECLARE result jsonb;
BEGIN
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 PERFORM set_config('crest.business_id',uuid_business::text,true);
 PERFORM id FROM crest_private.finance_controls WHERE business_id=uuid_business FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='FINANCE_ACCOUNT_SETUP_REQUIRED';END IF;
 result:=crest_private.owner_custody_cutover_boundary_data(uuid_business,requested_channel);
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 RETURN result;
END $read$;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_owner_custody_cutover_boundary(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;

-- Next exact component: owner_custody_initial_interval167
-- Held167 initial interval source on exact166 plus the held cutover prerequisite.
-- Read-only; no normal runtime grant, migration registration or close authority.
RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.read_fictional_owner_custody_initial_interval(
 credential_hash bytea,expected_session uuid,expected_actor uuid,expected_issuer text,expected_subject uuid,expected_provider_session uuid,provider_valid_until timestamptz,uuid_business uuid,requested_channel uuid,through_on date
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $read$
DECLARE cutover jsonb;interval_source jsonb;result jsonb;cutover_on date;
BEGIN
 IF requested_channel IS NULL OR through_on IS NULL OR through_on>DATE '9999-12-31' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_CUSTODY_INITIAL_INTERVAL_REQUIRED';END IF;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 PERFORM set_config('crest.business_id',uuid_business::text,true);
 PERFORM id FROM crest_private.finance_controls WHERE business_id=uuid_business FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='FINANCE_ACCOUNT_SETUP_REQUIRED';END IF;
 cutover:=crest_private.owner_custody_cutover_boundary_data(uuid_business,requested_channel);
 cutover_on:=(cutover->>'cutoverOn')::date;
 -- Do not relabel an intraday boundary or a one-day interval as an ordinary
 -- multi-day window. Those need their dedicated source/roster path first.
 IF through_on<=cutover_on OR ((cutover->>'cutoverAt')::timestamptz AT TIME ZONE (cutover->>'timeZone'))::time<>TIME '00:00:00'
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_CUSTODY_INITIAL_BOUNDARY_ROSTER_REQUIRED';END IF;
 interval_source:=crest_private.owner_custody_interval_alias_inventory_data(uuid_business,requested_channel,cutover_on,through_on);
 result:=jsonb_build_object('schemaVersion',6,'purpose','owner.custody.initial.interval.inventory','businessId',uuid_business,'channelId',requested_channel,'throughOn',through_on,'cutoverBoundary',cutover,'intervalSource',interval_source);
 IF octet_length(result::text)>6291456 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='OWNER_CUSTODY_INITIAL_INTERVAL_SOURCE_LIMIT';END IF;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 RETURN result||jsonb_build_object('sourceInventorySha256',encode(sha256(convert_to(result::text,'UTF8')),'hex'));
END $read$;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_owner_custody_initial_interval(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,date) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;

-- Next exact component: owner_custody_initial_interval167_v2
-- Held167 initial interval source on exact166 plus the held cutover prerequisite.
-- Read-only; no normal runtime grant, migration registration or close authority.
RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.read_fictional_owner_custody_initial_interval_v2(
 credential_hash bytea,expected_session uuid,expected_actor uuid,expected_issuer text,expected_subject uuid,expected_provider_session uuid,provider_valid_until timestamptz,uuid_business uuid,requested_channel uuid,through_on date
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $read$
DECLARE cutover jsonb;interval_source jsonb;result jsonb;cutover_on date;
BEGIN
 IF requested_channel IS NULL OR through_on IS NULL OR through_on>DATE '9999-12-31' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_CUSTODY_INITIAL_INTERVAL_REQUIRED';END IF;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 PERFORM set_config('crest.business_id',uuid_business::text,true);
 PERFORM id FROM crest_private.finance_controls WHERE business_id=uuid_business FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='FINANCE_ACCOUNT_SETUP_REQUIRED';END IF;
 cutover:=crest_private.owner_custody_cutover_boundary_data(uuid_business,requested_channel);
 cutover_on:=(cutover->>'cutoverOn')::date;
 -- Same-day source windows retain identical day-end controls. The outer
 -- approved cutover boundary supplies the real opening; intraday needs a roster.
 IF through_on<cutover_on OR ((cutover->>'cutoverAt')::timestamptz AT TIME ZONE (cutover->>'timeZone'))::time<>TIME '00:00:00'
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_CUSTODY_INITIAL_BOUNDARY_ROSTER_REQUIRED';END IF;
 interval_source:=crest_private.owner_custody_interval_alias_inventory_data(uuid_business,requested_channel,cutover_on,through_on);
 result:=jsonb_build_object('schemaVersion',6,'purpose','owner.custody.initial.interval.inventory','businessId',uuid_business,'channelId',requested_channel,'throughOn',through_on,'cutoverBoundary',cutover,'intervalSource',interval_source);
 IF octet_length(result::text)>6291456 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='OWNER_CUSTODY_INITIAL_INTERVAL_SOURCE_LIMIT';END IF;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 RETURN result||jsonb_build_object('sourceInventorySha256',encode(sha256(convert_to(result::text,'UTF8')),'hex'));
END $read$;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_owner_custody_initial_interval_v2(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,date) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;

-- Next exact component: owner_custody_initial_reviews167
-- Held167 immutable initial owner decisions on exact166 plus held cutover/source prerequisites.
-- A recorded decision is not a reconciliation approval or period-close authority.
RESET ROLE;
DO $baseline$ BEGIN
 IF (SELECT count(*) FROM supabase_migrations.schema_migrations)<>166 OR NOT EXISTS(SELECT FROM supabase_migrations.schema_migrations WHERE version='20270526185000' AND name='owner_custody_interval_history') OR to_regclass('crest.owner_custody_initial_reviews') IS NOT NULL THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='CUSTODY_INITIAL_REVIEW_BASELINE_REQUIRED';END IF;
END $baseline$;
SET LOCAL ROLE crest_schema_owner;
CREATE TABLE crest.owner_custody_initial_reviews(
 id uuid PRIMARY KEY,business_id uuid NOT NULL REFERENCES crest.businesses(id),sequence bigint NOT NULL CHECK(sequence>0),channel_id uuid NOT NULL,owner_actor_id uuid NOT NULL,account_id uuid NOT NULL,
 cutover_id uuid NOT NULL,cutover_on date NOT NULL,through_on date NOT NULL,prior_review_id uuid,body jsonb NOT NULL,source_snapshot jsonb NOT NULL,source_sha256 text NOT NULL CHECK(source_sha256~'^[a-f0-9]{64}$'),
 operation_id uuid NOT NULL,recovery_epoch uuid NOT NULL,created_by uuid NOT NULL,created_at timestamptz NOT NULL DEFAULT clock_timestamp() CHECK(isfinite(created_at)),
 UNIQUE(business_id,id),UNIQUE(business_id,sequence),UNIQUE(business_id,operation_id),CHECK(created_by=owner_actor_id),CHECK(cutover_on<=through_on),CHECK(id IS DISTINCT FROM prior_review_id),
 FOREIGN KEY(business_id,prior_review_id) REFERENCES crest.owner_custody_initial_reviews(business_id,id),FOREIGN KEY(business_id,cutover_id) REFERENCES crest.opening_cutovers(business_id,id),
 FOREIGN KEY(business_id,owner_actor_id) REFERENCES crest.memberships(business_id,actor_id),FOREIGN KEY(business_id,account_id) REFERENCES crest.accounts(business_id,id),FOREIGN KEY(business_id,operation_id,created_by) REFERENCES crest_private.operations(business_id,operation_id,actor_id)
);
CREATE UNIQUE INDEX custody_initial_single_revision ON crest.owner_custody_initial_reviews(business_id,prior_review_id) WHERE prior_review_id IS NOT NULL;
CREATE UNIQUE INDEX custody_initial_initial_review ON crest.owner_custody_initial_reviews(business_id,channel_id,cutover_on,through_on) WHERE prior_review_id IS NULL;
ALTER TABLE crest.owner_custody_initial_reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE crest.owner_custody_initial_reviews FORCE ROW LEVEL SECURITY;
GRANT SELECT,INSERT ON crest.owner_custody_initial_reviews TO crest_finance_account_owner;
GRANT SELECT ON crest.owner_custody_initial_reviews TO crest_finance_integrity_owner;
CREATE POLICY custody_initial_read ON crest.owner_custody_initial_reviews FOR SELECT TO crest_finance_account_owner USING(business_id=nullif(current_setting('crest.business_id',true),'')::uuid);
CREATE POLICY custody_initial_integrity ON crest.owner_custody_initial_reviews FOR SELECT TO crest_finance_integrity_owner USING(true);
CREATE POLICY custody_initial_append ON crest.owner_custody_initial_reviews FOR INSERT TO crest_finance_account_owner WITH CHECK(business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND created_by=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
CREATE TRIGGER custody_initial_retained BEFORE UPDATE OR DELETE OR TRUNCATE ON crest.owner_custody_initial_reviews FOR EACH STATEMENT EXECUTE FUNCTION crest_private.reject_command_history_removal();
CREATE POLICY custody_initial_operation_read ON crest_private.operations FOR SELECT TO crest_finance_account_owner USING(command_type='finance.owner.custody_initial.record' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
CREATE POLICY custody_initial_operation_claim ON crest_private.operations FOR INSERT TO crest_finance_account_owner WITH CHECK(command_type='finance.owner.custody_initial.record' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND created_by=actor_id AND state='pending' AND schema_version=1 AND origin='manual' AND import_row_id IS NULL);
CREATE POLICY custody_initial_operation_finish ON crest_private.operations FOR UPDATE TO crest_finance_account_owner USING(command_type='finance.owner.custody_initial.record' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND state='pending') WITH CHECK(command_type='finance.owner.custody_initial.record' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND state='committed' AND result_schema_version=1);
CREATE POLICY custody_initial_operation_integrity ON crest_private.operations FOR SELECT TO crest_finance_integrity_owner USING(command_type='finance.owner.custody_initial.record');
CREATE POLICY custody_initial_audit_integrity ON crest_private.audit_events FOR SELECT TO crest_finance_integrity_owner USING(entity_kind='owner_custody_initial_reviews');
CREATE POLICY custody_initial_audit_append ON crest_private.audit_events FOR INSERT TO crest_finance_account_owner WITH CHECK(entity_kind='owner_custody_initial_reviews' AND action='record' AND entity_version=1 AND origin='manual' AND import_row_id IS NULL AND reason IS NOT NULL AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND created_by=actor_id);
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.custody_initial_review_body(value jsonb) RETURNS jsonb LANGUAGE plpgsql IMMUTABLE SET search_path=pg_catalog,pg_temp AS $body$
DECLARE ref jsonb;span jsonb;d jsonb;item jsonb;support jsonb;field text;
BEGIN
 IF jsonb_typeof(value) IS DISTINCT FROM 'object' OR NOT value?&ARRAY['reference','interval','priorReviewId','decisions','reason'] OR value-ARRAY['reference','interval','priorReviewId','decisions','reason']<>'{}'::jsonb OR octet_length(value::text)>1048576 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_INITIAL_REVIEW_INPUT_REQUIRED';END IF;
 ref:=value->'reference';span:=value->'interval';d:=value->'decisions';
 IF jsonb_typeof(ref) IS DISTINCT FROM 'object' OR NOT ref?&ARRAY['operationId','recoveryEpoch','reviewId'] OR ref-ARRAY['operationId','recoveryEpoch','reviewId']<>'{}'::jsonb OR EXISTS(SELECT FROM jsonb_each(ref) x WHERE jsonb_typeof(x.value) IS DISTINCT FROM 'string' OR x.value#>>'{}'!~'^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$') OR(SELECT count(DISTINCT x.value) FROM jsonb_each(ref) x)<>3
 OR jsonb_typeof(span) IS DISTINCT FROM 'object' OR NOT span?&ARRAY['channelId','throughOn'] OR span-ARRAY['channelId','throughOn']<>'{}'::jsonb OR jsonb_typeof(span->'channelId') IS DISTINCT FROM 'string' OR span->>'channelId'!~'^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$'
 OR jsonb_typeof(span->'throughOn') IS DISTINCT FROM 'string' OR span->>'throughOn'!~'^[0-9]{4}-[0-9]{2}-[0-9]{2}$' OR NOT isfinite((span->>'throughOn')::date)
 OR jsonb_typeof(value->'reason') IS DISTINCT FROM 'string' OR char_length(value->>'reason')<1 OR char_length(value->>'reason')>1000 OR value->>'reason'<>btrim(value->>'reason') OR value->>'reason'~'[[:cntrl:]]'
 OR (value->'priorReviewId'<>'null'::jsonb AND(jsonb_typeof(value->'priorReviewId') IS DISTINCT FROM 'string' OR value->>'priorReviewId'!~'^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$' OR value->>'priorReviewId'=ref->>'reviewId'))
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_INITIAL_REVIEW_INPUT_REQUIRED';END IF;
 IF jsonb_typeof(d) IS DISTINCT FROM 'object' OR NOT d?&ARRAY['sourceInventorySha256','aliasSequence','attestation','timing','exceptions'] OR d-ARRAY['sourceInventorySha256','aliasSequence','attestation','timing','exceptions']<>'{}'::jsonb OR jsonb_typeof(d->'sourceInventorySha256') IS DISTINCT FROM 'string' OR d->>'sourceInventorySha256'!~'^[a-f0-9]{64}$' OR jsonb_typeof(d->'aliasSequence') IS DISTINCT FROM 'string' OR d->>'aliasSequence'!~'^(0|[1-9][0-9]{0,18})$' OR(d->>'aliasSequence')::numeric>9223372036854775807
 OR jsonb_typeof(d->'attestation') IS DISTINCT FROM 'object' OR NOT(d->'attestation')?&ARRAY['scope','reviewed','evidence','reason'] OR(d->'attestation')-ARRAY['scope','reviewed','evidence','reason']<>'{}'::jsonb OR jsonb_typeof(d->'attestation'->'scope') IS DISTINCT FROM 'string' OR d->'attestation'->>'scope'<>'crest_business_activity' OR jsonb_typeof(d->'attestation'->'reviewed') IS DISTINCT FROM 'boolean'
 OR jsonb_typeof(d->'timing') IS DISTINCT FROM 'array' OR jsonb_array_length(d->'timing')>20000 OR jsonb_typeof(d->'exceptions') IS DISTINCT FROM 'array' OR jsonb_array_length(d->'exceptions')>1000 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_INITIAL_REVIEW_INPUT_REQUIRED';END IF;
 FOR item IN SELECT d->'attestation' UNION ALL SELECT x FROM jsonb_array_elements(d->'exceptions') x LOOP
  IF jsonb_typeof(item->'reason') IS DISTINCT FROM 'string' OR char_length(item->>'reason')<1 OR char_length(item->>'reason')>1000 OR item->>'reason'<>btrim(item->>'reason') OR item->>'reason'~'[[:cntrl:]]' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_INITIAL_REVIEW_INPUT_REQUIRED';END IF;
 END LOOP;
 FOR item IN SELECT x FROM jsonb_array_elements(d->'exceptions') x LOOP IF jsonb_typeof(item) IS DISTINCT FROM 'object' OR NOT item?&ARRAY['id','reason','evidence'] OR item-ARRAY['id','reason','evidence']<>'{}'::jsonb OR jsonb_typeof(item->'id') IS DISTINCT FROM 'string' OR item->>'id'!~'^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_INITIAL_REVIEW_INPUT_REQUIRED';END IF;END LOOP;
 IF (SELECT count(DISTINCT x->>'id') FROM jsonb_array_elements(d->'exceptions') x)<>jsonb_array_length(d->'exceptions') THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_INITIAL_REVIEW_INPUT_REQUIRED';END IF;
 FOR item IN SELECT x FROM jsonb_array_elements(d->'timing') x LOOP
  IF jsonb_typeof(item) IS DISTINCT FROM 'object' OR NOT item?&ARRAY['movementId','offsetCents','cents','expectedClearOn','evidence'] OR item-ARRAY['movementId','offsetCents','cents','expectedClearOn','evidence']<>'{}'::jsonb OR jsonb_typeof(item->'movementId') IS DISTINCT FROM 'string' OR item->>'movementId'!~'^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$' OR jsonb_typeof(item->'offsetCents') IS DISTINCT FROM 'string' OR item->>'offsetCents'!~'^(0|[1-9][0-9]{0,18})$' OR jsonb_typeof(item->'cents') IS DISTINCT FROM 'string' OR item->>'cents'!~'^[1-9][0-9]{0,18}$' OR(item->>'offsetCents')::numeric+(item->>'cents')::numeric>9223372036854775807 OR jsonb_typeof(item->'expectedClearOn') IS DISTINCT FROM 'string' OR item->>'expectedClearOn'!~'^[0-9]{4}-[0-9]{2}-[0-9]{2}$' OR(item->>'expectedClearOn')::date<=(span->>'throughOn')::date THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_INITIAL_REVIEW_INPUT_REQUIRED';END IF;
 END LOOP;
 FOR support IN SELECT d->'attestation'->'evidence' UNION ALL SELECT x->'evidence' FROM jsonb_array_elements(d->'timing') x UNION ALL SELECT x->'evidence' FROM jsonb_array_elements(d->'exceptions') x LOOP
  IF jsonb_typeof(support) IS DISTINCT FROM 'object' OR NOT support?&ARRAY['reference','sha256'] OR support-ARRAY['reference','sha256']<>'{}'::jsonb OR jsonb_typeof(support->'reference') IS DISTINCT FROM 'string' OR char_length(support->>'reference')<1 OR char_length(support->>'reference')>1000 OR support->>'reference'<>btrim(support->>'reference') OR support->>'reference'~'[[:cntrl:]]' OR jsonb_typeof(support->'sha256') IS DISTINCT FROM 'string' OR support->>'sha256'!~'^[a-f0-9]{64}$' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_INITIAL_REVIEW_INPUT_REQUIRED';END IF;
 END LOOP;
 RETURN value;
END $body$;
REVOKE ALL ON FUNCTION crest_private.custody_initial_review_body(jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.custody_initial_review_body(jsonb) TO crest_finance_account_owner;
CREATE FUNCTION crest_private.owner_custody_initial_inventory_data(business uuid,channel uuid,through_on date) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $source$
DECLARE cutover jsonb;interval_source jsonb;result jsonb;cutover_on date;
BEGIN
 IF business IS NULL OR channel IS NULL OR through_on IS NULL OR through_on>DATE '9999-12-31' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_CUSTODY_INITIAL_INTERVAL_REQUIRED';END IF;
 cutover:=crest_private.owner_custody_cutover_boundary_data(business,channel);cutover_on:=(cutover->>'cutoverOn')::date;
 IF through_on<cutover_on OR ((cutover->>'cutoverAt')::timestamptz AT TIME ZONE (cutover->>'timeZone'))::time<>TIME '00:00:00' THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_CUSTODY_INITIAL_BOUNDARY_ROSTER_REQUIRED';END IF;
 interval_source:=crest_private.owner_custody_interval_alias_inventory_data(business,channel,cutover_on,through_on);
 result:=jsonb_build_object('schemaVersion',6,'purpose','owner.custody.initial.interval.inventory','businessId',business,'channelId',channel,'throughOn',through_on,'cutoverBoundary',cutover,'intervalSource',interval_source);
 IF octet_length(result::text)>6291456 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='OWNER_CUSTODY_INITIAL_INTERVAL_SOURCE_LIMIT';END IF;
 RETURN result||jsonb_build_object('sourceInventorySha256',encode(sha256(convert_to(result::text,'UTF8')),'hex'));
END $source$;
REVOKE ALL ON FUNCTION crest_private.owner_custody_initial_inventory_data(uuid,uuid,date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.owner_custody_initial_inventory_data(uuid,uuid,date) TO crest_finance_account_owner;
CREATE FUNCTION crest_private.custody_initial_review_receipt(business uuid,review uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $receipt$
DECLARE saved crest.owner_custody_initial_reviews;op record;result jsonb;anchor jsonb;
BEGIN
 SELECT * INTO STRICT saved FROM crest.owner_custody_initial_reviews WHERE business_id=business AND id=review;
 anchor:=saved.source_snapshot->'cutoverBoundary';
 IF saved.body IS DISTINCT FROM crest_private.custody_initial_review_body(saved.body)
 OR saved.source_sha256 IS DISTINCT FROM saved.body->'decisions'->>'sourceInventorySha256' OR saved.source_sha256 IS DISTINCT FROM saved.source_snapshot->>'sourceInventorySha256'
 OR saved.source_sha256<>encode(sha256(convert_to((saved.source_snapshot-'sourceInventorySha256')::text,'UTF8')),'hex')
 OR saved.source_snapshot->>'schemaVersion' IS DISTINCT FROM '6' OR saved.source_snapshot->>'purpose' IS DISTINCT FROM 'owner.custody.initial.interval.inventory'
 OR(saved.body->'reference'->>'reviewId',saved.body->'reference'->>'operationId',saved.body->'reference'->>'recoveryEpoch',saved.body->'interval'->>'channelId',saved.body->'interval'->>'throughOn',saved.body->>'priorReviewId') IS DISTINCT FROM(saved.id::text,saved.operation_id::text,saved.recovery_epoch::text,saved.channel_id::text,saved.through_on::text,saved.prior_review_id::text)
 OR(saved.source_snapshot->>'businessId',saved.source_snapshot->>'channelId',saved.source_snapshot->>'throughOn',saved.source_snapshot->'intervalSource'->>'aliasSequence',anchor->>'cutoverId',anchor->>'cutoverOn',anchor->>'ownerId',anchor->>'accountId') IS DISTINCT FROM(saved.business_id::text,saved.channel_id::text,saved.through_on::text,saved.body->'decisions'->>'aliasSequence',saved.cutover_id::text,saved.cutover_on::text,saved.owner_actor_id::text,saved.account_id::text)
 OR saved.sequence<>(SELECT count(*) FROM crest.owner_custody_initial_reviews WHERE business_id=business AND sequence<=saved.sequence)
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CUSTODY_INITIAL_REVIEW_HISTORY_REQUIRED';END IF;
 result:=jsonb_build_object('schemaVersion',1,'profile','crest.owner-custody-initial-review.v1','businessId',business,'reviewId',saved.id,'operationId',saved.operation_id,'recoveryEpoch',saved.recovery_epoch,'sequence',saved.sequence::text,'body',saved.body,'sourceSnapshot',saved.source_snapshot,'sourceCompletenessVerified',false,'closeAuthorized',false);
 SELECT operation_row.command_type,operation_row.state,operation_row.schema_version,operation_row.result_schema_version,operation_row.result,operation_row.actor_id,operation_row.created_by,operation_row.recovery_epoch,operation_row.origin,operation_row.import_row_id,operation_row.payload_hash INTO STRICT op FROM crest_private.operations operation_row WHERE operation_row.business_id=business AND operation_row.operation_id=saved.operation_id;
 IF(op.command_type,op.state,op.schema_version,op.result_schema_version,op.actor_id,op.created_by,op.recovery_epoch,op.origin) IS DISTINCT FROM('finance.owner.custody_initial.record'::text,'committed'::text,1,1,saved.created_by,saved.created_by,saved.recovery_epoch,'manual'::text)
 OR op.import_row_id IS NOT NULL OR op.result IS DISTINCT FROM result OR op.payload_hash<>encode(sha256(convert_to(jsonb_build_array('finance.owner.custody_initial.record',1,business,saved.created_by,saved.recovery_epoch,saved.body)::text,'UTF8')),'hex')
 OR EXISTS(SELECT FROM crest.atomic_finance_groups g WHERE(g.business_id,g.operation_id)=(business,saved.operation_id))
 OR NOT EXISTS(SELECT FROM crest_private.audit_events a WHERE a.business_id=business AND a.operation_id=saved.operation_id AND a.actor_id=saved.created_by AND a.created_by=saved.created_by AND a.entity_kind='owner_custody_initial_reviews' AND a.entity_id=saved.id AND a.entity_version=1 AND a.action='record' AND a.reason=saved.body->>'reason' AND a.origin='manual' AND a.import_row_id IS NULL AND a.delta=jsonb_build_object('schemaVersion',1,'before',NULL,'after',result)) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CUSTODY_INITIAL_REVIEW_HISTORY_REQUIRED';END IF;
 RETURN result;
END $receipt$;
REVOKE ALL ON FUNCTION crest_private.custody_initial_review_receipt(uuid,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.custody_initial_review_receipt(uuid,uuid) TO crest_finance_account_owner;
CREATE FUNCTION crest_private.verify_custody_initial_review() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $verify$
BEGIN PERFORM crest_private.custody_initial_review_receipt(NEW.business_id,NEW.id);RETURN NULL;END $verify$;
REVOKE ALL ON FUNCTION crest_private.verify_custody_initial_review() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.verify_custody_initial_review() TO crest_schema_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_private.lock_custody_initial_review() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $fence$
DECLARE prior crest.owner_custody_initial_reviews;current_source jsonb;
BEGIN
 PERFORM id FROM crest_private.finance_controls WHERE business_id=NEW.business_id FOR UPDATE;
 IF NOT FOUND OR NOT EXISTS(SELECT FROM crest_private.business_recovery_authorities a WHERE a.business_id=NEW.business_id AND a.active_epoch=NEW.recovery_epoch AND a.writes_enabled) OR NOT EXISTS(SELECT FROM crest_private.operations o WHERE o.business_id=NEW.business_id AND o.operation_id=NEW.operation_id AND o.actor_id=NEW.created_by AND o.state='pending' AND o.command_type='finance.owner.custody_initial.record') THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='CUSTODY_INITIAL_REVIEW_FENCE_REQUIRED';END IF;
 current_source:=crest_private.owner_custody_initial_inventory_data(NEW.business_id,NEW.channel_id,NEW.through_on);
 IF NEW.source_snapshot IS DISTINCT FROM current_source OR NEW.source_sha256 IS DISTINCT FROM current_source->>'sourceInventorySha256'
 OR (NEW.cutover_id::text,NEW.cutover_on::text,NEW.owner_actor_id::text,NEW.account_id::text) IS DISTINCT FROM(current_source->'cutoverBoundary'->>'cutoverId',current_source->'cutoverBoundary'->>'cutoverOn',current_source->'cutoverBoundary'->>'ownerId',current_source->'cutoverBoundary'->>'accountId') THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CUSTODY_INITIAL_REVIEW_SOURCE_REQUIRED';END IF;
 SELECT * INTO prior FROM crest.owner_custody_initial_reviews WHERE business_id=NEW.business_id AND channel_id=NEW.channel_id AND through_on=NEW.through_on ORDER BY sequence DESC LIMIT 1;
 IF NEW.prior_review_id IS DISTINCT FROM prior.id THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CUSTODY_INITIAL_REVIEW_REVISION_REQUIRED';END IF;
 RETURN NEW;
END $fence$;
REVOKE ALL ON FUNCTION crest_private.lock_custody_initial_review() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.lock_custody_initial_review() TO crest_schema_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_account_owner;
SET LOCAL ROLE crest_schema_owner;
CREATE CONSTRAINT TRIGGER custody_initial_original_verified AFTER INSERT ON crest.owner_custody_initial_reviews DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION crest_private.verify_custody_initial_review();
CREATE TRIGGER custody_initial_source_fence BEFORE INSERT ON crest.owner_custody_initial_reviews FOR EACH ROW EXECUTE FUNCTION crest_private.lock_custody_initial_review();
RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.record_fictional_owner_custody_initial_review(credential_hash bytea,expected_session uuid,expected_actor uuid,expected_issuer text,expected_subject uuid,expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,expected_epoch uuid,body jsonb) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $save$
DECLARE operation uuid;review uuid;digest text;old crest_private.operations;current_source jsonb;last_review uuid;next_sequence bigint;saved_receipt jsonb;claimed uuid;
BEGIN
 body:=crest_private.custody_initial_review_body(body);operation:=(body->'reference'->>'operationId')::uuid;review:=(body->'reference'->>'reviewId')::uuid;
 IF expected_epoch IS NULL OR(body->'reference'->>'recoveryEpoch')::uuid<>expected_epoch THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_INITIAL_REVIEW_INPUT_REQUIRED';END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 PERFORM set_config('crest.business_id',requested_business::text,true),set_config('crest.actor_id',expected_actor::text,true),set_config('crest.operation_id',operation::text,true);
 digest:=encode(sha256(convert_to(jsonb_build_array('finance.owner.custody_initial.record',1,requested_business,expected_actor,expected_epoch,body)::text,'UTF8')),'hex');
 PERFORM id FROM crest_private.finance_controls WHERE business_id=requested_business FOR UPDATE;IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='FINANCE_ACCOUNT_SETUP_REQUIRED';END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 SELECT * INTO old FROM crest_private.operations WHERE business_id=requested_business AND operation_id=operation;
 IF FOUND THEN IF(old.command_type,old.state,old.recovery_epoch,old.payload_hash) IS DISTINCT FROM('finance.owner.custody_initial.record'::text,'committed'::text,expected_epoch,digest) THEN RETURN jsonb_build_object('state','conflict','reason','operation');END IF;RETURN jsonb_build_object('state','committed','receipt',crest_private.custody_initial_review_receipt(requested_business,review));END IF;
 current_source:=crest_private.owner_custody_initial_inventory_data(requested_business,(body->'interval'->>'channelId')::uuid,(body->'interval'->>'throughOn')::date);
 IF(body->'decisions'->>'sourceInventorySha256',body->'decisions'->>'aliasSequence') IS DISTINCT FROM(current_source->>'sourceInventorySha256',current_source->'intervalSource'->>'aliasSequence') THEN RETURN jsonb_build_object('state','conflict','reason','source');END IF;
 SELECT id INTO last_review FROM crest.owner_custody_initial_reviews WHERE business_id=requested_business AND channel_id=(record_fictional_owner_custody_initial_review.body->'interval'->>'channelId')::uuid AND through_on=(record_fictional_owner_custody_initial_review.body->'interval'->>'throughOn')::date ORDER BY sequence DESC LIMIT 1;
 IF last_review IS DISTINCT FROM(body->>'priorReviewId')::uuid THEN RETURN jsonb_build_object('state','conflict','reason','revision');END IF;
 INSERT INTO crest_private.operations(business_id,operation_id,actor_id,command_type,schema_version,recovery_epoch,payload_hash,created_by,origin) VALUES(requested_business,operation,expected_actor,'finance.owner.custody_initial.record',1,expected_epoch,digest,expected_actor,'manual') ON CONFLICT(business_id,operation_id) DO NOTHING RETURNING id INTO claimed;
 IF claimed IS NULL THEN RETURN jsonb_build_object('state','conflict','reason','operation');END IF;
 SELECT coalesce(max(sequence),0)+1 INTO next_sequence FROM crest.owner_custody_initial_reviews WHERE business_id=requested_business;
 INSERT INTO crest.owner_custody_initial_reviews(id,business_id,sequence,channel_id,owner_actor_id,account_id,cutover_id,cutover_on,through_on,prior_review_id,body,source_snapshot,source_sha256,operation_id,recovery_epoch,created_by)
 VALUES(review,requested_business,next_sequence,(body->'interval'->>'channelId')::uuid,(current_source->'cutoverBoundary'->>'ownerId')::uuid,(current_source->'cutoverBoundary'->>'accountId')::uuid,(current_source->'cutoverBoundary'->>'cutoverId')::uuid,(current_source->'cutoverBoundary'->>'cutoverOn')::date,(body->'interval'->>'throughOn')::date,(body->>'priorReviewId')::uuid,body,current_source,current_source->>'sourceInventorySha256',operation,expected_epoch,expected_actor);
 saved_receipt:=jsonb_build_object('schemaVersion',1,'profile','crest.owner-custody-initial-review.v1','businessId',requested_business,'reviewId',review,'operationId',operation,'recoveryEpoch',expected_epoch,'sequence',next_sequence::text,'body',body,'sourceSnapshot',current_source,'sourceCompletenessVerified',false,'closeAuthorized',false);
 INSERT INTO crest_private.audit_events(business_id,operation_id,actor_id,created_by,entity_kind,entity_id,entity_version,action,reason,delta,origin) VALUES(requested_business,operation,expected_actor,expected_actor,'owner_custody_initial_reviews',review,1,'record',body->>'reason',jsonb_build_object('schemaVersion',1,'before',NULL,'after',saved_receipt),'manual');
 UPDATE crest_private.operations SET state='committed',result_schema_version=1,result=saved_receipt WHERE business_id=requested_business AND operation_id=operation;
 RETURN jsonb_build_object('state','committed','receipt',saved_receipt);
END $save$;
REVOKE ALL ON FUNCTION crest_commands.record_fictional_owner_custody_initial_review(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,jsonb) FROM PUBLIC;
CREATE FUNCTION crest_commands.lookup_fictional_owner_custody_initial_review(credential_hash bytea,expected_session uuid,expected_actor uuid,expected_issuer text,expected_subject uuid,expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,original_epoch uuid,original_operation uuid,original_review uuid) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $lookup$
DECLARE saved crest_private.operations;
BEGIN
 IF original_epoch IS NULL OR original_operation IS NULL OR original_review IS NULL OR original_epoch IN(original_operation,original_review) OR original_operation=original_review THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_INITIAL_REVIEW_INPUT_REQUIRED';END IF;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 PERFORM set_config('crest.business_id',requested_business::text,true),set_config('crest.actor_id',expected_actor::text,true),set_config('crest.operation_id',original_operation::text,true);
 SELECT * INTO saved FROM crest_private.operations WHERE business_id=requested_business AND operation_id=original_operation;
 IF NOT FOUND THEN RETURN jsonb_build_object('state',CASE WHEN EXISTS(SELECT FROM crest_private.business_recovery_authorities WHERE business_id=requested_business AND active_epoch=original_epoch) THEN 'absent' ELSE 'review_required' END);END IF;
 IF(saved.command_type,saved.state,saved.recovery_epoch) IS DISTINCT FROM('finance.owner.custody_initial.record'::text,'committed'::text,original_epoch) OR saved.result->>'reviewId' IS DISTINCT FROM original_review::text THEN RETURN jsonb_build_object('state','review_required');END IF;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 RETURN jsonb_build_object('state','committed','receipt',crest_private.custody_initial_review_receipt(requested_business,original_review));
END $lookup$;
REVOKE ALL ON FUNCTION crest_commands.lookup_fictional_owner_custody_initial_review(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.custody_initial_review_current(business uuid,review uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $current$
DECLARE saved crest.owner_custody_initial_reviews;source jsonb;source_current boolean;superseded boolean;
BEGIN
 SELECT * INTO STRICT saved FROM crest.owner_custody_initial_reviews WHERE business_id=business AND id=review;
 PERFORM crest_private.custody_initial_review_receipt(business,review);
 source:=crest_private.owner_custody_initial_inventory_data(business,saved.channel_id,saved.through_on);source_current:=source->>'sourceInventorySha256'=saved.source_sha256;
 SELECT EXISTS(SELECT FROM crest.owner_custody_initial_reviews later WHERE later.business_id=business AND later.prior_review_id=review) INTO superseded;
 RETURN jsonb_build_object('schemaVersion',1,'businessId',business,'reviewId',review,'sourceCurrent',source_current,'superseded',superseded,'current',source_current AND NOT superseded,'sourceCompletenessVerified',false,'closeAuthorized',false);
END $current$;
REVOKE ALL ON FUNCTION crest_private.custody_initial_review_current(uuid,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.custody_initial_review_current(uuid,uuid) TO crest_finance_account_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.read_fictional_owner_custody_initial_review_status(credential_hash bytea,expected_session uuid,expected_actor uuid,expected_issuer text,expected_subject uuid,expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,requested_review uuid) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $read$
DECLARE result jsonb;
BEGIN
 IF requested_review IS NULL THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_INITIAL_REVIEW_INPUT_REQUIRED';END IF;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);PERFORM set_config('crest.business_id',requested_business::text,true);
 PERFORM id FROM crest_private.finance_controls WHERE business_id=requested_business FOR SHARE;IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='FINANCE_ACCOUNT_SETUP_REQUIRED';END IF;
 result:=crest_private.custody_initial_review_current(requested_business,requested_review);
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);RETURN result;
END $read$;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_owner_custody_initial_review_status(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;

-- Next exact component: owner_custody_initial_retirement167
-- Held167 initial absent-attempt retirement; no ordinary runtime admission.
RESET ROLE;
DO $baseline$ BEGIN
 IF(SELECT count(*) FROM supabase_migrations.schema_migrations)<>166 OR NOT EXISTS(SELECT FROM supabase_migrations.schema_migrations WHERE version='20270526185000' AND name='owner_custody_interval_history') OR to_regclass('crest.owner_custody_initial_reviews') IS NULL
 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='CUSTODY_INITIAL_REVIEW_BASELINE_REQUIRED';END IF;
END $baseline$;
SET LOCAL ROLE crest_schema_owner;
CREATE POLICY custody_initial_retire_operation_read ON crest_private.operations FOR SELECT TO crest_finance_account_owner USING(command_type='finance.owner.custody_initial.retire' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
CREATE POLICY custody_initial_retire_operation_claim ON crest_private.operations FOR INSERT TO crest_finance_account_owner WITH CHECK(command_type='finance.owner.custody_initial.retire' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND created_by=actor_id AND state='pending' AND schema_version=1 AND origin='manual' AND import_row_id IS NULL);
CREATE POLICY custody_initial_retire_operation_finish ON crest_private.operations FOR UPDATE TO crest_finance_account_owner USING(command_type='finance.owner.custody_initial.retire' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND state='pending') WITH CHECK(command_type='finance.owner.custody_initial.retire' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND state='committed' AND result_schema_version=1);
CREATE POLICY custody_initial_retire_operation_integrity ON crest_private.operations FOR SELECT TO crest_finance_integrity_owner USING(command_type='finance.owner.custody_initial.retire');
CREATE POLICY custody_initial_retire_audit_append ON crest_private.audit_events FOR INSERT TO crest_finance_account_owner WITH CHECK(entity_kind='owner_custody_initial_reviews' AND action='retire' AND entity_version=1 AND origin='manual' AND import_row_id IS NULL AND reason IS NOT NULL AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND created_by=actor_id);
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.custody_initial_review_retirement_receipt(business uuid,operation uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $receipt$
DECLARE o record;r jsonb;retire_reason text;
BEGIN
 SELECT command_type,state,schema_version,result_schema_version,result,actor_id,created_by,origin,import_row_id,payload_hash,recovery_epoch INTO STRICT o FROM crest_private.operations WHERE(business_id,operation_id)=(business,operation);
 r:=o.result;retire_reason:=r->>'reason';
 IF(o.command_type,o.state,o.schema_version,o.result_schema_version,o.created_by,o.origin) IS DISTINCT FROM('finance.owner.custody_initial.retire'::text,'committed'::text,1,1,o.actor_id,'manual'::text) OR o.import_row_id IS NOT NULL
 OR r IS DISTINCT FROM jsonb_build_object('schemaVersion',1,'businessId',business,'operationId',operation,'reviewId',r->>'reviewId','originalEpoch',r->>'originalEpoch','reviewEpoch',o.recovery_epoch,'reason',retire_reason,'auditEventId',r->>'auditEventId')
 OR r->>'reviewId' IS NULL OR r->>'originalEpoch' IS NULL OR r->>'auditEventId' IS NULL
 OR retire_reason IS NULL OR char_length(retire_reason) NOT BETWEEN 1 AND 1000 OR retire_reason<>btrim(retire_reason) OR retire_reason~'[[:cntrl:]]'
 OR o.payload_hash<>encode(sha256(convert_to(jsonb_build_array('finance.owner.custody_initial.retire',1,business,o.actor_id,o.recovery_epoch,(r->>'originalEpoch')::uuid,operation,(r->>'reviewId')::uuid,retire_reason)::text,'UTF8')),'hex')
 OR EXISTS(SELECT FROM crest.owner_custody_initial_reviews a WHERE a.business_id=business AND(a.id=(r->>'reviewId')::uuid OR a.operation_id=operation)) OR EXISTS(SELECT FROM crest.atomic_finance_groups g WHERE(g.business_id,g.operation_id)=(business,operation))
 OR NOT EXISTS(SELECT FROM crest_private.audit_events a WHERE(a.id,a.business_id,a.operation_id,a.actor_id,a.created_by,a.entity_kind,a.entity_id,a.entity_version,a.action,a.reason,a.origin)=((r->>'auditEventId')::uuid,business,operation,o.actor_id,o.actor_id,'owner_custody_initial_reviews',(r->>'reviewId')::uuid,1,'retire',retire_reason,'manual') AND a.import_row_id IS NULL AND a.delta=jsonb_build_object('schemaVersion',1,'before',NULL,'after',r))
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CUSTODY_INITIAL_REVIEW_RETIREMENT_REQUIRED';END IF;
 RETURN r;
END $receipt$;
REVOKE ALL ON FUNCTION crest_private.custody_initial_review_retirement_receipt(uuid,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.custody_initial_review_retirement_receipt(uuid,uuid) TO crest_finance_account_owner;
CREATE FUNCTION crest_private.verify_custody_initial_review_retirement() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $verify$
BEGIN PERFORM crest_private.custody_initial_review_retirement_receipt(NEW.business_id,NEW.operation_id);RETURN NULL;END $verify$;
REVOKE ALL ON FUNCTION crest_private.verify_custody_initial_review_retirement() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.verify_custody_initial_review_retirement() TO crest_schema_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
SET LOCAL ROLE crest_schema_owner;
CREATE CONSTRAINT TRIGGER custody_initial_review_retirement_verify AFTER INSERT OR UPDATE ON crest_private.operations DEFERRABLE INITIALLY DEFERRED FOR EACH ROW WHEN(NEW.command_type='finance.owner.custody_initial.retire' AND NEW.state='committed') EXECUTE FUNCTION crest_private.verify_custody_initial_review_retirement();
RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.lookup_fictional_owner_custody_initial_review_current(
 credential_hash bytea,expected_session uuid,expected_actor uuid,expected_issuer text,expected_subject uuid,expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,
 original_epoch uuid,original_operation uuid,original_review uuid
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $lookup$
DECLARE saved crest_private.operations;r jsonb;
BEGIN
 IF original_epoch IS NULL OR original_operation IS NULL OR original_review IS NULL OR original_operation IN(original_epoch,original_review) OR original_epoch=original_review THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_INITIAL_REVIEW_INPUT_REQUIRED';END IF;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 PERFORM set_config('crest.business_id',requested_business::text,true),set_config('crest.actor_id',expected_actor::text,true),set_config('crest.operation_id',original_operation::text,true);
 SELECT * INTO saved FROM crest_private.operations WHERE(business_id,operation_id)=(requested_business,original_operation);
 IF FOUND AND saved.command_type='finance.owner.custody_initial.retire' AND saved.state='committed' THEN
  r:=crest_private.custody_initial_review_retirement_receipt(requested_business,original_operation);
  IF(r->>'reviewId',r->>'originalEpoch') IS DISTINCT FROM(original_review::text,original_epoch::text) THEN RETURN jsonb_build_object('state','review_required');END IF;
  RETURN jsonb_build_object('state','retired','receipt',r);
 END IF;
 RETURN crest_commands.lookup_fictional_owner_custody_initial_review($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11);
END $lookup$;
REVOKE ALL ON FUNCTION crest_commands.lookup_fictional_owner_custody_initial_review_current(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid) FROM PUBLIC;
CREATE FUNCTION crest_commands.retire_fictional_owner_custody_initial_review(
 credential_hash bytea,expected_session uuid,expected_actor uuid,expected_issuer text,expected_subject uuid,expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,review_epoch uuid,
 original_epoch uuid,original_operation uuid,original_review uuid,reason text
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $retire$
DECLARE original jsonb;r jsonb;claimed uuid;digest text;audit uuid:=gen_random_uuid();
BEGIN
 IF reason IS NULL OR char_length(reason) NOT BETWEEN 1 AND 1000 OR reason<>btrim(reason) OR reason~'[[:cntrl:]]' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_INITIAL_REVIEW_INPUT_REQUIRED';END IF;
 original:=crest_commands.lookup_fictional_owner_custody_initial_review_current($1,$2,$3,$4,$5,$6,$7,$8,$10,$11,$12);
 IF original->>'state' IN('committed','retired') THEN RETURN original;END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 PERFORM id FROM crest_private.finance_controls WHERE business_id=requested_business FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='FINANCE_ACCOUNT_SETUP_REQUIRED';END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 original:=crest_commands.lookup_fictional_owner_custody_initial_review_current($1,$2,$3,$4,$5,$6,$7,$8,$10,$11,$12);
 IF original->>'state' IN('committed','retired') THEN RETURN original;END IF;
 -- A fresh authorized review may close a genuinely absent older-epoch attempt.
 -- Never overwrite any operation or review merely because lookup needs review.
 IF EXISTS(SELECT FROM crest_private.operations o WHERE o.business_id=requested_business AND o.operation_id=original_operation) OR EXISTS(SELECT FROM crest.owner_custody_initial_reviews r0 WHERE r0.business_id=requested_business AND(r0.id=original_review OR r0.operation_id=original_operation)) THEN RETURN jsonb_build_object('state','review_required');END IF;
 r:=jsonb_build_object('schemaVersion',1,'businessId',requested_business,'operationId',original_operation,'reviewId',original_review,'originalEpoch',original_epoch,'reviewEpoch',review_epoch,'reason',reason,'auditEventId',audit);
 digest:=encode(sha256(convert_to(jsonb_build_array('finance.owner.custody_initial.retire',1,requested_business,expected_actor,review_epoch,original_epoch,original_operation,original_review,reason)::text,'UTF8')),'hex');
 INSERT INTO crest_private.operations(business_id,operation_id,actor_id,command_type,schema_version,recovery_epoch,payload_hash,created_by,origin)
 VALUES(requested_business,original_operation,expected_actor,'finance.owner.custody_initial.retire',1,review_epoch,digest,expected_actor,'manual') ON CONFLICT(business_id,operation_id) DO NOTHING RETURNING id INTO claimed;
 IF claimed IS NULL THEN RETURN crest_commands.lookup_fictional_owner_custody_initial_review_current($1,$2,$3,$4,$5,$6,$7,$8,$10,$11,$12);END IF;
 INSERT INTO crest_private.audit_events(id,business_id,operation_id,actor_id,created_by,entity_kind,entity_id,entity_version,action,reason,delta,origin)
 VALUES(audit,requested_business,original_operation,expected_actor,expected_actor,'owner_custody_initial_reviews',original_review,1,'retire',reason,jsonb_build_object('schemaVersion',1,'before',NULL,'after',r),'manual');
 UPDATE crest_private.operations SET state='committed',result_schema_version=1,result=r WHERE(business_id,operation_id)=(requested_business,original_operation);
 RETURN jsonb_build_object('state','retired','receipt',r);
END $retire$;
REVOKE ALL ON FUNCTION crest_commands.retire_fictional_owner_custody_initial_review(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,text) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;

-- A new operation cannot recycle a review ID from a retired attempt.
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.refuse_retired_custody_initial_review() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $fence$
BEGIN
 IF EXISTS(SELECT FROM crest_private.operations o WHERE o.business_id=NEW.business_id AND o.command_type='finance.owner.custody_initial.retire' AND o.state='committed' AND o.result->>'reviewId'=NEW.id::text) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CUSTODY_INITIAL_REVIEW_RETIRED';END IF;RETURN NEW;
END $fence$;
REVOKE ALL ON FUNCTION crest_private.refuse_retired_custody_initial_review() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.refuse_retired_custody_initial_review() TO crest_schema_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
SET LOCAL ROLE crest_schema_owner;
CREATE TRIGGER custody_initial_retired_id BEFORE INSERT ON crest.owner_custody_initial_reviews FOR EACH ROW EXECUTE FUNCTION crest_private.refuse_retired_custody_initial_review();
RESET ROLE;

-- Next exact component: owner_custody_initial_save_fence167
-- Held167 acquire mutation authority before a save's original-receipt preread.
-- Prevent concurrent shared-session readers from deadlocking on lock upgrade.
-- Standalone original lookup remains read-only and available while paused.
RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.lock_fictional_owner_custody_initial_review_save(
 credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,epoch uuid
) RETURNS jsonb LANGUAGE sql VOLATILE SECURITY DEFINER
SET search_path=pg_catalog,pg_temp SET row_security=on AS $fence$
 SELECT crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true)
$fence$;
REVOKE ALL ON FUNCTION crest_commands.lock_fictional_owner_custody_initial_review_save(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;

-- Next exact component: owner_custody_initial_sources167
-- Held167 complete initial-review vocabulary22 on exact166; no normal admission.
RESET ROLE;
DO $baseline$ BEGIN
 IF (SELECT count(*) FROM supabase_migrations.schema_migrations)<>166 OR NOT EXISTS(SELECT FROM supabase_migrations.schema_migrations WHERE version='20270526185000' AND name='owner_custody_interval_history') OR to_regclass('crest.owner_custody_initial_reviews') IS NULL
 OR (SELECT encode(sha256(convert_to(replace(prosrc,E'\r\n',E'\n'),'UTF8')),'hex') FROM pg_proc WHERE oid='crest_commands.business_source_page_v21(uuid,text,text,text[],integer)'::regprocedure) IS DISTINCT FROM '387ef119dbb5ae47f0a187c4c38b2d08c5a02da2a4a1185097ab3ff5842762c1'
 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='CUSTODY_INITIAL_REVIEW_SOURCE_BASE_REQUIRED';END IF;
END $baseline$;
SET LOCAL ROLE crest_schema_owner;
GRANT SELECT(id,business_id,sequence,channel_id,owner_actor_id,account_id,cutover_id,cutover_on,through_on,prior_review_id,body,source_snapshot,source_sha256,operation_id,recovery_epoch,created_by,created_at) ON crest.owner_custody_initial_reviews TO crest_business_source_owner;
CREATE POLICY current_business_source_scope ON crest.owner_custody_initial_reviews FOR SELECT TO crest_business_source_owner USING(business_id=nullif(current_setting('crest.business_source_business',true),'')::uuid);
CREATE FUNCTION crest_private.business_source_dictionary_v22() RETURNS TABLE(source_name text,fields text[],business_column text)
LANGUAGE sql STABLE SET search_path=pg_catalog,pg_temp AS $dictionary$
 SELECT * FROM crest_private.business_source_dictionary_v21()
 UNION ALL SELECT 'crest.owner_custody_initial_reviews',ARRAY['id','business_id','sequence','channel_id','owner_actor_id','account_id','cutover_id','cutover_on','through_on','prior_review_id','body','source_snapshot','source_sha256','operation_id','recovery_epoch','created_by','created_at'],'business_id'
$dictionary$;
REVOKE ALL ON FUNCTION crest_private.business_source_dictionary_v22() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.business_source_dictionary_v22() TO crest_business_source_owner;
CREATE FUNCTION crest_commands.business_source_page_v22(requested_business uuid,requested_source text,expected_snapshot text,after_key text[],page_size integer)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER
SET search_path=pg_catalog,pg_temp SET row_security=on SET timezone='UTC' SET datestyle='ISO, YMD' SET bytea_output='hex' SET extra_float_digits=3 AS $source$
DECLARE d record; source_oid oid; pk text[]; projection text; key_sql text; keys jsonb; data jsonb; snapshot_value text; token text; next_cursor jsonb; types jsonb;
BEGIN
 IF current_setting('transaction_isolation')<>'repeatable read' OR current_setting('transaction_read_only')<>'on'
 THEN RAISE EXCEPTION USING ERRCODE='25001',MESSAGE='BUSINESS_SOURCE_SNAPSHOT_REQUIRED'; END IF;
 IF page_size IS NULL OR page_size<1 OR page_size>100 OR requested_business IS NULL
  OR (after_key IS NOT NULL AND (expected_snapshot IS NULL OR cardinality(after_key)<1 OR cardinality(after_key)>16 OR array_position(after_key,NULL) IS NOT NULL))
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='BUSINESS_SOURCE_REQUEST_REQUIRED'; END IF;
 SELECT * INTO d FROM crest_private.business_source_dictionary_v22() WHERE source_name=requested_source;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='BUSINESS_SOURCE_REQUEST_REQUIRED'; END IF;
 PERFORM crest_commands.business_configuration_export_context(requested_business);
 PERFORM set_config('crest.business_source_business',requested_business::text,true);
 snapshot_value:=pg_current_snapshot()::text;
 IF octet_length(snapshot_value)>16384 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='BUSINESS_SOURCE_LIMIT'; END IF;
 token:=encode(sha256(convert_to(jsonb_build_array('crest.business.rows/owner-custody-initial-review-sources-v1',requested_business,pg_backend_pid(),transaction_timestamp(),snapshot_value)::text,'UTF8')),'hex');
 IF expected_snapshot IS NOT NULL AND expected_snapshot<>token THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='BUSINESS_SOURCE_SNAPSHOT_CHANGED'; END IF;
 source_oid:=to_regclass(d.source_name);
 IF d.source_name=ANY(ARRAY['crest.owner_custody_initial_reviews','crest.owner_funding_splits','crest.owner_external_alias_actions','crest.owner_external_match_actions','crest.owner_external_envelopes','crest.owner_external_evidence_revisions','crest.owner_actual_capital_returns','crest.owner_contribution_movements','crest.owner_funding_corrections','crest.owner_funding_correction_consumptions','crest.owner_contribution_lots','crest.owner_obligations','crest.financial_events','crest.owner_custody_range_movements','crest.owner_capital_return_reversals','crest.journal_lines']) AND (d.fields IS DISTINCT FROM(SELECT array_agg(a.attname::text ORDER BY a.attnum) FROM pg_attribute a WHERE a.attrelid=source_oid AND a.attnum>0 AND NOT a.attisdropped)
 OR NOT EXISTS(SELECT FROM pg_class WHERE oid=source_oid AND relkind='r' AND relowner='crest_schema_owner'::regrole AND relrowsecurity AND relforcerowsecurity))
 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_EXTERNAL_MATCH_SOURCE_SCHEMA_REQUIRED';END IF;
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
RESET ROLE;ALTER FUNCTION crest_commands.business_source_page_v22(uuid,text,text,text[],integer) OWNER TO crest_business_source_owner;
REVOKE ALL ON FUNCTION crest_commands.business_source_page_v22(uuid,text,text,text[],integer) FROM PUBLIC;

-- Next exact component: session_metadata_locking167
-- Held167 session metadata protocol. No identity, financial or token-policy change.
RESET ROLE;
DO $base$ BEGIN
 IF (SELECT count(*) FROM supabase_migrations.schema_migrations)<>166 OR NOT EXISTS(SELECT FROM supabase_migrations.schema_migrations WHERE version='20270526185000' AND name='owner_custody_interval_history') THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='SESSION_METADATA_BASE_REQUIRED'; END IF;
 IF NOT EXISTS(SELECT FROM pg_catalog.pg_proc WHERE oid='crest_commands.admit_session_request(bytea,text)'::regprocedure AND md5(prosrc)='1deb7ba7485343cb88f00885a00f9ad8' AND proowner='crest_session_owner'::regrole AND prosecdef AND provolatile='v' AND proconfig=ARRAY['search_path=pg_catalog, pg_temp','row_security=on']) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='SESSION_METADATA_ORIGINAL_REQUIRED'; END IF;
 IF NOT EXISTS(SELECT FROM pg_catalog.pg_proc WHERE oid='crest_commands.bind_browser_session(bytea,bytea,bytea)'::regprocedure AND md5(prosrc)='0e7ea02d6ded6f751fb01dd11aebd721' AND proowner='crest_session_owner'::regrole AND prosecdef AND provolatile='v' AND proconfig=ARRAY['search_path=pg_catalog, pg_temp','row_security=on']) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='SESSION_METADATA_ORIGINAL_REQUIRED'; END IF;
 IF pg_catalog.has_schema_privilege('crest_session_owner','crest_commands','CREATE') THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='SESSION_METADATA_OWNER_REQUIRED'; END IF;
END $base$;
GRANT CREATE ON SCHEMA crest_commands TO crest_session_owner;
SET LOCAL ROLE crest_session_owner;
CREATE OR REPLACE FUNCTION crest_commands.admit_session_request(credential bytea,request_bucket text)
RETURNS boolean LANGUAGE plpgsql VOLATILE SECURITY DEFINER
SET search_path=pg_catalog,pg_temp SET row_security=on AS $admit$
DECLARE parent_id uuid; stamp timestamptz;
BEGIN
  IF current_setting('transaction_isolation')<>'read committed' THEN RAISE EXCEPTION USING ERRCODE='25001',MESSAGE='CREST_SESSION_ADMISSION_FRESH_READ_REQUIRED'; END IF;
  IF credential IS NULL OR octet_length(credential)<>32 OR request_bucket IS NULL OR request_bucket NOT IN ('ordinary','logout') THEN
    RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CREST_SESSION_ADMISSION_INPUT_REQUIRED';
  END IF;
  -- Only this session root is locked, with no subsequent actor/business lock.
  -- Existing expired/revoked sessions may reserve logout work; this is not eligibility.
  SELECT s.id INTO parent_id FROM crest_private.app_sessions s WHERE s.token_hash=credential FOR SHARE;
  IF NOT FOUND THEN RETURN false; END IF;
  PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('crest.session.metadata.v1:'||parent_id::text,0));
  stamp:=clock_timestamp();
  -- Logical TTL is one minute. At most 240 rows/session are produced by this API;
  -- bounded pruning also tolerates privileged fixture/maintenance backlogs.
  DELETE FROM crest_private.session_request_admissions WHERE id IN
    (SELECT id FROM crest_private.session_request_admissions WHERE session_id=parent_id AND admitted_at<=stamp-interval '1 minute'
      ORDER BY admitted_at,id LIMIT 240);
  -- Future timestamps remain counted after a backward clock step: fail conservative.
  IF (SELECT count(*) FROM crest_private.session_request_admissions WHERE session_id=parent_id AND bucket=request_bucket
      AND admitted_at>stamp-interval '1 minute')>=120 THEN RETURN false; END IF;
  INSERT INTO crest_private.session_request_admissions(session_id,bucket,admitted_at) VALUES(parent_id,request_bucket,stamp);
  RETURN true;
END
$admit$;
CREATE OR REPLACE FUNCTION crest_commands.bind_browser_session(credential bytea,csrf_digest bytea,previous_credential bytea)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER
SET search_path=pg_catalog,pg_temp SET row_security=on AS $bind$
DECLARE current_row jsonb; stamp bigint; new_proof uuid; parent_id uuid;
BEGIN
  IF current_setting('transaction_isolation')<>'read committed' THEN RAISE EXCEPTION USING ERRCODE='25001',MESSAGE='CREST_BROWSER_FRESH_READ_REQUIRED'; END IF;
  IF credential IS NULL OR octet_length(credential)<>32 OR csrf_digest IS NULL OR octet_length(csrf_digest)<>32
    OR (previous_credential IS NOT NULL AND (octet_length(previous_credential)<>32 OR previous_credential=credential)) THEN
    RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CREST_BROWSER_INPUT_REQUIRED';
  END IF;
  -- Lock all actor roots, then all session roots in UUID order for replacement.
  PERFORM a.id FROM crest_private.actors a WHERE EXISTS
    (SELECT 1 FROM crest_private.app_sessions s WHERE s.actor_id=a.id AND s.token_hash IN (credential,previous_credential)) ORDER BY a.id FOR SHARE OF a;
  IF previous_credential IS NULL THEN
    SELECT s.id INTO parent_id FROM crest_private.app_sessions s WHERE s.token_hash=credential FOR SHARE OF s;
    IF parent_id IS NOT NULL THEN PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('crest.session.metadata.v1:'||parent_id::text,0)); END IF;
  ELSE
    PERFORM s.id FROM crest_private.app_sessions s WHERE s.token_hash IN (credential,previous_credential) ORDER BY s.id FOR UPDATE OF s;
  END IF;
  current_row:=crest_commands.app_session_snapshot(credential);stamp:=floor(extract(epoch FROM clock_timestamp())*1000)::bigint;
  IF current_row IS NULL OR stamp>=(current_row->'session'->>'expiresAt')::bigint
    OR ((current_row->'session'->>'trusted')::boolean AND stamp-(current_row->'session'->>'lastActiveAt')::bigint>=604800000)
    OR NOT crest_commands.provider_session_is_live((current_row->'binding'->>'subject')::uuid,(current_row->'binding'->>'providerSessionId')::uuid) THEN
    RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='CREST_BROWSER_SESSION_DENIED';
  END IF;
  INSERT INTO crest_private.session_csrf_tokens(session_id,token_hash) VALUES((current_row->>'id')::uuid,csrf_digest) RETURNING id INTO new_proof;
  -- Always retain the just-issued proof even if timestamps tie or clock steps.
  DELETE FROM crest_private.session_csrf_tokens WHERE session_id=(current_row->>'id')::uuid AND id<>new_proof AND id NOT IN
    (SELECT id FROM crest_private.session_csrf_tokens WHERE session_id=(current_row->>'id')::uuid AND id<>new_proof ORDER BY created_at DESC,id DESC LIMIT 7);
  IF previous_credential IS NOT NULL THEN PERFORM crest_commands.revoke_app_session(previous_credential,gen_random_uuid()); END IF;
  RETURN jsonb_build_object('id',current_row->>'id');
END
$bind$;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_session_owner;

-- Next exact component: period_close_cost_inventory167
-- Held167 known cost sources and financial-period source fence on exact166.
-- No close authority, normal grants, or changes to accepted migration bytes.
RESET ROLE;
DO $base$ BEGIN
 IF (SELECT count(*) FROM supabase_migrations.schema_migrations)<>166 OR NOT EXISTS(SELECT FROM supabase_migrations.schema_migrations WHERE version='20270526185000' AND name='owner_custody_interval_history') THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='PERIOD_CLOSE_COST_BASE_REQUIRED';END IF;
END $base$;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_private.fence_period_close_cost_revision() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $fence$
DECLARE prior_on date;next_on date;
BEGIN
 PERFORM set_config('crest.business_id',NEW.business_id::text,true);
 -- The same fence is acquired before the closing collector reads these sources.
 -- A source writer waiting behind a close rechecks the newly locked generation.
 PERFORM id FROM crest_private.finance_controls WHERE business_id=NEW.business_id FOR UPDATE;
 IF TG_TABLE_SCHEMA='crest' AND TG_TABLE_NAME='expense_revisions' THEN
  next_on:=(NEW.payload->>'paidOn')::date;
  SELECT (r.payload->>'paidOn')::date INTO prior_on FROM crest.expense_revisions r WHERE r.business_id=NEW.business_id AND r.expense_id=NEW.expense_id ORDER BY r.revision DESC LIMIT 1;
 ELSIF TG_TABLE_SCHEMA='crest' AND TG_TABLE_NAME='supplier_bill_draft_revisions' THEN
  next_on:=(NEW.payload->>'incurredOn')::date;
  SELECT (r.payload->>'incurredOn')::date INTO prior_on FROM crest.supplier_bill_draft_revisions r WHERE r.business_id=NEW.business_id AND r.bill_id=NEW.bill_id ORDER BY r.revision DESC LIMIT 1;
 ELSE RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='PERIOD_CLOSE_COST_SCOPE_REQUIRED';END IF;
 IF EXISTS(SELECT FROM crest.accounting_periods p JOIN LATERAL(SELECT l.state FROM crest.accounting_period_locks l WHERE l.business_id=p.business_id AND l.period_id=p.id ORDER BY l.generation DESC LIMIT 1) latest ON true
  WHERE p.business_id=NEW.business_id AND latest.state='locked' AND(next_on BETWEEN p.starts_on AND p.through_on OR prior_on BETWEEN p.starts_on AND p.through_on))
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='ACCOUNTING_PERIOD_LOCKED';END IF;
 RETURN NEW;
END $fence$;
REVOKE ALL ON FUNCTION crest_private.fence_period_close_cost_revision() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.fence_period_close_cost_revision() TO crest_schema_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_account_owner;
SET LOCAL ROLE crest_schema_owner;
CREATE TRIGGER close_cost_revision_fence BEFORE INSERT ON crest.expense_revisions FOR EACH ROW EXECUTE FUNCTION crest_private.fence_period_close_cost_revision();
CREATE TRIGGER close_cost_revision_fence BEFORE INSERT ON crest.supplier_bill_draft_revisions FOR EACH ROW EXECUTE FUNCTION crest_private.fence_period_close_cost_revision();
RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.read_fictional_period_close_cost_inventory(
 credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,requested_period uuid,expected_generation bigint
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on SET timezone='UTC' AS $costs$
DECLARE period crest.accounting_periods;generation bigint;expenses jsonb;bills jsonb;posted_expenses jsonb;posted_bills jsonb;body jsonb;
BEGIN
 IF requested_period IS NULL OR expected_generation IS NULL OR expected_generation<0 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='PERIOD_CLOSE_INPUT_REQUIRED';END IF;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);PERFORM set_config('crest.business_id',business::text,true);
 PERFORM id FROM crest_private.finance_controls WHERE business_id=business FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='FINANCE_ACCOUNT_SETUP_REQUIRED';END IF;
 SELECT * INTO STRICT period FROM crest.accounting_periods p WHERE p.business_id=business AND p.id=requested_period;
 SELECT coalesce(max(l.generation),0) INTO generation FROM crest.accounting_period_locks l WHERE l.business_id=business AND l.period_id=period.id;
 IF generation<>expected_generation THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='PERIOD_CLOSE_GENERATION_CONFLICT';END IF;
 WITH expense_roots AS MATERIALIZED (
  SELECT DISTINCT r.expense_id FROM crest.expense_revisions r WHERE r.business_id=business AND ((r.payload->>'paidOn')::date<=period.through_on OR EXISTS(SELECT FROM crest.posted_expenses p WHERE p.business_id=business AND p.expense_id=r.expense_id AND p.incurred_on<=period.through_on))
 ),bill_roots AS MATERIALIZED (
  SELECT DISTINCT r.bill_id FROM crest.supplier_bill_draft_revisions r WHERE r.business_id=business AND ((r.payload->>'incurredOn')::date<=period.through_on OR EXISTS(SELECT FROM crest.supplier_payables p WHERE p.business_id=business AND p.bill_id=r.bill_id AND(p.review->>'incurredOn')::date<=period.through_on))
 ),expense_rows AS MATERIALIZED(SELECT r.* FROM crest.expense_revisions r JOIN expense_roots roots USING(expense_id) WHERE r.business_id=business ORDER BY r.expense_id,r.revision LIMIT 10001),
 bill_rows AS MATERIALIZED(SELECT r.* FROM crest.supplier_bill_draft_revisions r JOIN bill_roots roots USING(bill_id) WHERE r.business_id=business ORDER BY r.bill_id,r.revision LIMIT 10001),
 expense_posts AS MATERIALIZED(SELECT p.* FROM crest.posted_expenses p JOIN expense_roots roots USING(expense_id) WHERE p.business_id=business ORDER BY p.id LIMIT 10001),
 bill_posts AS MATERIALIZED(SELECT p.* FROM crest.supplier_payables p JOIN bill_roots roots USING(bill_id) WHERE p.business_id=business ORDER BY p.id LIMIT 10001)
 SELECT
  (SELECT coalesce(jsonb_agg(jsonb_build_object('businessId',r.business_id,'expenseId',r.expense_id,'revision',r.revision::text,'operationId',r.operation_id,'actorId',r.actor_id,'recordedAt',to_char(r.recorded_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),'payload',r.payload) ORDER BY r.expense_id,r.revision),'[]'::jsonb) FROM expense_rows r),
  (SELECT coalesce(jsonb_agg(jsonb_build_object('businessId',r.business_id,'billId',r.bill_id,'revision',r.revision::text,'operationId',r.operation_id,'actorId',r.actor_id,'recordedAt',to_char(r.recorded_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),'payload',r.payload) ORDER BY r.bill_id,r.revision),'[]'::jsonb) FROM bill_rows r),
  (SELECT coalesce(jsonb_agg(jsonb_build_object('id',p.id,'expenseId',p.expense_id,'revision',p.expense_revision::text,'incurredOn',p.incurred_on,'paidOn',p.paid_on,'grossCents',p.gross_cents::text,'sourceSha256',encode(sha256(convert_to(to_jsonb(p)::text,'UTF8')),'hex')) ORDER BY p.id),'[]'::jsonb) FROM expense_posts p),
  (SELECT coalesce(jsonb_agg(jsonb_build_object('id',p.id,'billId',p.bill_id,'revision',p.bill_revision::text,'incurredOn',p.review->>'incurredOn','grossCents',p.gross_cents::text,'sourceSha256',encode(sha256(convert_to(to_jsonb(p)::text,'UTF8')),'hex')) ORDER BY p.id),'[]'::jsonb) FROM bill_posts p)
 INTO expenses,bills,posted_expenses,posted_bills;
 IF greatest(jsonb_array_length(expenses),jsonb_array_length(bills),jsonb_array_length(posted_expenses),jsonb_array_length(posted_bills))>10000 OR octet_length(expenses::text)+octet_length(bills::text)+octet_length(posted_expenses::text)+octet_length(posted_bills::text)>16777216 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='PERIOD_CLOSE_COST_CAPACITY_REQUIRED';END IF;
 body:=jsonb_build_object('profile','crest.period-close-cost-inventory.v1','businessId',business,'periodId',period.id,'periodGeneration',generation::text,'periodState',CASE WHEN generation%2=1 THEN 'locked' ELSE 'open' END,'startsOn',period.starts_on,'throughOn',period.through_on,'timeZone',period.time_zone,'openingBoundary',period.opening_boundary,
  'expenseRevisions',expenses,'billRevisions',bills,'postedExpenses',posted_expenses,'postedBills',posted_bills,'knownCostSourcesRead',true,'completeExceptionInventory',false,'lockAuthorized',false,'lockPerformed',false);
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 RETURN body||jsonb_build_object('sourceSha256',encode(sha256(convert_to(body::text,'UTF8')),'hex'));
END $costs$;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_period_close_cost_inventory(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;

-- Next exact component: period_close_cost_reviews167
-- Held167 explicit reviews/disclosures of current pending costs; no posting/close authority.
RESET ROLE;
DO $base$ BEGIN
 IF(SELECT count(*) FROM supabase_migrations.schema_migrations)<>166 OR to_regprocedure('crest_commands.read_fictional_period_close_cost_inventory(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint)') IS NULL THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLOSE_COST_BASE_REQUIRED';END IF;
END $base$;
SET LOCAL ROLE crest_schema_owner;
GRANT SELECT(business_id,actor_id,role,active) ON crest.memberships TO crest_finance_account_owner;
CREATE POLICY close_cost_owner_scope ON crest.memberships FOR SELECT TO crest_finance_account_owner USING(business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid);
GRANT SELECT(business_id,expense_id,revision,operation_id,actor_id,recorded_at,payload) ON crest.expense_revisions TO crest_finance_integrity_owner;
GRANT SELECT(business_id,bill_id,revision,operation_id,actor_id,recorded_at,payload) ON crest.supplier_bill_draft_revisions TO crest_finance_integrity_owner;
CREATE POLICY close_cost_expense_integrity ON crest.expense_revisions FOR SELECT TO crest_finance_integrity_owner USING(true);
CREATE POLICY close_cost_bill_integrity ON crest.supplier_bill_draft_revisions FOR SELECT TO crest_finance_integrity_owner USING(true);
CREATE POLICY close_cost_operation_read ON crest_private.operations FOR SELECT TO crest_finance_account_owner USING(command_type IN('finance.close_cost_review.save','finance.close_cost_review.retire') AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid);
CREATE POLICY close_cost_operation_claim ON crest_private.operations FOR INSERT TO crest_finance_account_owner WITH CHECK(command_type IN('finance.close_cost_review.save','finance.close_cost_review.retire') AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND created_by=actor_id AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND schema_version=1 AND state='pending' AND origin='manual' AND import_row_id IS NULL);
CREATE POLICY close_cost_operation_finish ON crest_private.operations FOR UPDATE TO crest_finance_account_owner USING(command_type IN('finance.close_cost_review.save','finance.close_cost_review.retire') AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND state='pending') WITH CHECK(command_type IN('finance.close_cost_review.save','finance.close_cost_review.retire') AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND state='committed' AND result_schema_version=1);
CREATE POLICY close_cost_operation_integrity ON crest_private.operations FOR SELECT TO crest_finance_integrity_owner USING(command_type IN('finance.close_cost_review.save','finance.close_cost_review.retire'));
CREATE POLICY close_cost_audit_integrity ON crest_private.audit_events FOR SELECT TO crest_finance_integrity_owner USING(entity_kind='period_close_cost_reviews');
CREATE POLICY close_cost_audit_append ON crest_private.audit_events FOR INSERT TO crest_finance_account_owner WITH CHECK(entity_kind='period_close_cost_reviews' AND entity_id=operation_id AND entity_version=1 AND action IN('review','retire') AND origin='manual' AND import_row_id IS NULL AND reason IS NOT NULL AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND created_by=actor_id AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
CREATE UNIQUE INDEX close_cost_review_sequence ON crest_private.operations(business_id,(result->>'periodId'),(result->>'itemKind'),(result->>'itemId'),((result->>'reviewSequence')::bigint)) WHERE command_type='finance.close_cost_review.save' AND state='committed';
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.close_cost_original_item(business uuid,kind text,item uuid,revision bigint) RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $item$
 SELECT CASE WHEN kind='expense_draft' THEN(SELECT jsonb_build_object('businessId',r.business_id,'expenseId',r.expense_id,'revision',r.revision::text,'operationId',r.operation_id,'actorId',r.actor_id,'recordedAt',to_char(r.recorded_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),'payload',r.payload) FROM crest.expense_revisions r WHERE r.business_id=business AND r.expense_id=item AND r.revision=$4)
 WHEN kind='supplier_bill_draft' THEN(SELECT jsonb_build_object('businessId',r.business_id,'billId',r.bill_id,'revision',r.revision::text,'operationId',r.operation_id,'actorId',r.actor_id,'recordedAt',to_char(r.recorded_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),'payload',r.payload) FROM crest.supplier_bill_draft_revisions r WHERE r.business_id=business AND r.bill_id=item AND r.revision=$4) END
$item$;
REVOKE ALL ON FUNCTION crest_private.close_cost_original_item(uuid,text,uuid,bigint) FROM PUBLIC;
CREATE FUNCTION crest_private.close_cost_review_receipt(business uuid,operation uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on SET datestyle='ISO, YMD' AS $receipt$
DECLARE o record;r jsonb;prior jsonb;p crest.accounting_periods;original jsonb;body jsonb;expected jsonb;action_name text;on_date date;
BEGIN
 SELECT q.command_type,q.state,q.schema_version,q.result_schema_version,q.result,q.actor_id,q.created_by,q.origin,q.import_row_id,q.payload_hash,q.recovery_epoch INTO STRICT o FROM crest_private.operations q WHERE q.business_id=business AND q.operation_id=operation;
 r:=o.result;
 IF(o.state,o.schema_version,o.result_schema_version,o.created_by,o.origin) IS DISTINCT FROM('committed'::text,1,1,o.actor_id,'manual'::text) OR o.import_row_id IS NOT NULL OR jsonb_typeof(r) IS DISTINCT FROM 'object' OR r->>'itemKind' NOT IN('expense_draft','supplier_bill_draft') OR r->>'itemKind' IS NULL OR r->>'periodId' IS NULL OR r->>'itemId' IS NULL OR r->>'auditEventId' IS NULL OR r->>'reason' IS NULL OR char_length(r->>'reason') NOT BETWEEN 1 AND 1000 OR r->>'reason'<>btrim(r->>'reason') OR r->>'reason'~'[[:cntrl:]]' THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLOSE_COST_HISTORY_REQUIRED';END IF;
 IF o.command_type='finance.close_cost_review.save' THEN
  SELECT * INTO STRICT p FROM crest.accounting_periods WHERE business_id=business AND id=(r->>'periodId')::uuid;
  original:=crest_private.close_cost_original_item(business,r->>'itemKind',(r->>'itemId')::uuid,(r->'item'->>'revision')::bigint);
  on_date:=(original->'payload'->>(CASE WHEN r->>'itemKind'='expense_draft' THEN 'paidOn' ELSE 'incurredOn' END))::date;
  IF jsonb_typeof(r->'periodGeneration') IS DISTINCT FROM 'string' OR jsonb_typeof(r->'reviewSequence') IS DISTINCT FROM 'string' OR jsonb_typeof(r->'sourceSha256') IS DISTINCT FROM 'string' OR jsonb_typeof(r->'recordedAt') IS DISTINCT FROM 'string' OR to_char((r->>'recordedAt')::timestamptz AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"') IS DISTINCT FROM r->>'recordedAt' OR original IS NULL OR r->'item' IS DISTINCT FROM original OR on_date>p.through_on OR(p.opening_boundary AND on_date<p.starts_on) OR(r->>'itemKind'='expense_draft' AND original->'payload'->>'voided' IS DISTINCT FROM 'false') OR r->>'periodGeneration'!~'^(0|[1-9][0-9]{0,18})$' OR(r->>'periodGeneration')::numeric>9223372036854775806 OR(r->>'periodGeneration')::numeric%2<>0 OR r->>'reviewSequence'!~'^[1-9][0-9]{0,18}$' OR(r->>'reviewSequence')::numeric>9223372036854775807 OR r->>'sourceSha256'!~'^[a-f0-9]{64}$' OR r->>'decision' NOT IN('reviewed','disclose_for_qualified_close') OR r->>'decision' IS NULL OR jsonb_typeof(r->'evidence') IS DISTINCT FROM 'object' OR (r->'evidence')-ARRAY['reference','sha256']<>'{}'::jsonb OR NOT((r->'evidence')?&ARRAY['reference','sha256']) OR jsonb_typeof(r->'evidence'->'reference') IS DISTINCT FROM 'string' OR char_length(r->'evidence'->>'reference') NOT BETWEEN 1 AND 200 OR r->'evidence'->>'reference'<>btrim(r->'evidence'->>'reference') OR r->'evidence'->>'reference'~'[[:cntrl:]]' OR jsonb_typeof(r->'evidence'->'sha256') IS DISTINCT FROM 'string' OR r->'evidence'->>'sha256'!~'^[a-f0-9]{64}$' THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLOSE_COST_HISTORY_REQUIRED';END IF;
  IF r->>'reviewSequence'='1' THEN IF r->'previousOperationId'<>'null'::jsonb THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLOSE_COST_LINEAGE_REQUIRED';END IF;
  ELSE SELECT q.result INTO STRICT prior FROM crest_private.operations q WHERE q.business_id=business AND q.operation_id=(r->>'previousOperationId')::uuid AND q.command_type='finance.close_cost_review.save' AND q.state='committed';IF(prior->>'periodId',prior->>'itemKind',prior->>'itemId',(prior->>'reviewSequence')::numeric+1) IS DISTINCT FROM(r->>'periodId',r->>'itemKind',r->>'itemId',(r->>'reviewSequence')::numeric) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLOSE_COST_LINEAGE_REQUIRED';END IF;END IF;
  expected:=jsonb_build_object('schemaVersion',1,'profile','crest.period-close-cost-review.v1','businessId',business,'operationId',operation,'recoveryEpoch',o.recovery_epoch,'periodId',p.id,'periodGeneration',r->>'periodGeneration','scope',jsonb_build_object('startsOn',p.starts_on,'throughOn',p.through_on,'timeZone',p.time_zone,'openingBoundary',p.opening_boundary),'itemKind',r->>'itemKind','itemId',(r->>'itemId')::uuid,'reviewSequence',r->>'reviewSequence','previousOperationId',r->'previousOperationId','sourceSha256',r->>'sourceSha256','decision',r->>'decision','item',original,'evidence',r->'evidence','reason',r->>'reason','auditEventId',(r->>'auditEventId')::uuid,'actorId',o.actor_id,'recordedAt',r->>'recordedAt','financialPostingAuthorized',false,'lockAuthorized',false);
  body:=jsonb_build_object('periodId',p.id,'periodGeneration',r->>'periodGeneration','itemKind',r->>'itemKind','itemId',(r->>'itemId')::uuid,'sourceSha256',r->>'sourceSha256','expectedPreviousOperationId',r->'previousOperationId','decision',r->>'decision','evidence',r->'evidence','reason',r->>'reason');
  IF o.payload_hash<>encode(sha256(convert_to(jsonb_build_array(o.command_type,1,business,o.actor_id,o.recovery_epoch,body)::text,'UTF8')),'hex') THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLOSE_COST_HISTORY_REQUIRED';END IF;action_name:='review';
 ELSIF o.command_type='finance.close_cost_review.retire' THEN
  IF r->>'originalEpoch' IS NULL THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLOSE_COST_HISTORY_REQUIRED';END IF;
  expected:=jsonb_build_object('schemaVersion',1,'profile','crest.period-close-cost-review-retirement.v1','businessId',business,'operationId',operation,'originalEpoch',(r->>'originalEpoch')::uuid,'reviewEpoch',o.recovery_epoch,'periodId',(r->>'periodId')::uuid,'itemKind',r->>'itemKind','itemId',(r->>'itemId')::uuid,'reason',r->>'reason','auditEventId',(r->>'auditEventId')::uuid);
  IF o.payload_hash<>encode(sha256(convert_to(jsonb_build_array(o.command_type,1,business,o.actor_id,o.recovery_epoch,(r->>'originalEpoch')::uuid,operation,(r->>'periodId')::uuid,r->>'itemKind',(r->>'itemId')::uuid,r->>'reason')::text,'UTF8')),'hex') THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLOSE_COST_HISTORY_REQUIRED';END IF;action_name:='retire';
 ELSE RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLOSE_COST_HISTORY_REQUIRED';END IF;
 IF r IS DISTINCT FROM expected OR EXISTS(SELECT FROM crest.atomic_finance_groups g WHERE g.business_id=business AND g.operation_id=operation) OR EXISTS(SELECT FROM crest.accounting_period_locks l WHERE l.business_id=business AND l.operation_id=operation) OR NOT EXISTS(SELECT FROM crest_private.audit_events a WHERE a.id=(r->>'auditEventId')::uuid AND a.business_id=business AND a.operation_id=operation AND a.entity_kind='period_close_cost_reviews' AND a.entity_id=operation AND a.entity_version=1 AND a.action=action_name AND a.reason=r->>'reason' AND a.actor_id=o.actor_id AND a.created_by=o.actor_id AND a.origin='manual' AND a.import_row_id IS NULL AND a.delta=jsonb_build_object('schemaVersion',1,'before',NULL,'after',r)) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLOSE_COST_HISTORY_REQUIRED';END IF;
 RETURN r;
END $receipt$;
REVOKE ALL ON FUNCTION crest_private.close_cost_review_receipt(uuid,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.close_cost_review_receipt(uuid,uuid) TO crest_finance_account_owner;
CREATE FUNCTION crest_private.verify_close_cost_review() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $verify$
BEGIN PERFORM crest_private.close_cost_review_receipt(NEW.business_id,NEW.operation_id);RETURN NULL;END $verify$;
REVOKE ALL ON FUNCTION crest_private.verify_close_cost_review() FROM PUBLIC;GRANT EXECUTE ON FUNCTION crest_private.verify_close_cost_review() TO crest_schema_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
SET LOCAL ROLE crest_schema_owner;
CREATE CONSTRAINT TRIGGER close_cost_review_verified AFTER INSERT OR UPDATE ON crest_private.operations DEFERRABLE INITIALLY DEFERRED FOR EACH ROW WHEN(NEW.command_type IN('finance.close_cost_review.save','finance.close_cost_review.retire') AND NEW.state='committed') EXECUTE FUNCTION crest_private.verify_close_cost_review();
CREATE FUNCTION crest_private.close_cost_pending_items(wire jsonb) RETURNS jsonb LANGUAGE sql IMMUTABLE SET search_path=pg_catalog,pg_temp AS $items$
 WITH expenses AS(SELECT DISTINCT ON(value->>'expenseId') value FROM jsonb_array_elements(wire->'expenseRevisions') ORDER BY value->>'expenseId',(value->>'revision')::bigint DESC),bills AS(SELECT DISTINCT ON(value->>'billId') value FROM jsonb_array_elements(wire->'billRevisions') ORDER BY value->>'billId',(value->>'revision')::bigint DESC),items AS(
 SELECT 'expense_draft' AS kind,e.value->>'expenseId' AS id,e.value AS item FROM expenses e WHERE e.value->'payload'->>'voided'='false' AND e.value->'payload'->>'paidOn'<=wire->>'throughOn' AND(NOT(wire->>'openingBoundary')::boolean OR e.value->'payload'->>'paidOn'>=wire->>'startsOn') AND NOT EXISTS(SELECT FROM jsonb_array_elements(wire->'postedExpenses') p WHERE p->>'expenseId'=e.value->>'expenseId' AND p->>'paidOn'<=wire->>'throughOn')
 UNION ALL SELECT 'supplier_bill_draft',b.value->>'billId',b.value FROM bills b WHERE b.value->'payload'->>'incurredOn'<=wire->>'throughOn' AND(NOT(wire->>'openingBoundary')::boolean OR b.value->'payload'->>'incurredOn'>=wire->>'startsOn') AND NOT EXISTS(SELECT FROM jsonb_array_elements(wire->'postedBills') p WHERE p->>'billId'=b.value->>'billId' AND p->>'incurredOn'<=wire->>'throughOn'))
 SELECT coalesce(jsonb_agg(jsonb_build_object('itemKind',kind,'itemId',id,'item',item) ORDER BY kind,id),'[]'::jsonb) FROM items
$items$;
REVOKE ALL ON FUNCTION crest_private.close_cost_pending_items(jsonb) FROM PUBLIC;GRANT EXECUTE ON FUNCTION crest_private.close_cost_pending_items(jsonb) TO crest_finance_account_owner;
RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.lock_fictional_close_cost_review_save(credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,epoch uuid) RETURNS jsonb LANGUAGE sql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $fence$ SELECT crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true) $fence$;
REVOKE ALL ON FUNCTION crest_commands.lock_fictional_close_cost_review_save(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid) FROM PUBLIC;
CREATE FUNCTION crest_commands.lookup_fictional_close_cost_review(credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,original_epoch uuid,operation uuid,period uuid,kind text,item uuid) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $lookup$
DECLARE saved crest_private.operations;r jsonb;
BEGIN
 IF original_epoch IS NULL OR operation IS NULL OR period IS NULL OR item IS NULL OR kind IS NULL OR kind NOT IN('expense_draft','supplier_bill_draft') THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CLOSE_COST_INPUT_REQUIRED';END IF;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id',operation::text,true);
 SELECT * INTO saved FROM crest_private.operations o WHERE o.business_id=business AND o.operation_id=$10;
 IF NOT FOUND THEN RETURN jsonb_build_object('state',CASE WHEN EXISTS(SELECT FROM crest_private.business_recovery_authorities a WHERE a.business_id=business AND a.active_epoch=original_epoch) THEN 'absent' ELSE 'review_required' END);END IF;
 IF saved.state<>'committed' OR(saved.result->>'periodId',saved.result->>'itemKind',saved.result->>'itemId') IS DISTINCT FROM(period::text,kind,item::text) OR(saved.command_type='finance.close_cost_review.save' AND saved.recovery_epoch<>original_epoch) OR(saved.command_type='finance.close_cost_review.retire' AND saved.result->>'originalEpoch'<>original_epoch::text) THEN RETURN jsonb_build_object('state','review_required');END IF;
 r:=crest_private.close_cost_review_receipt(business,operation);PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);RETURN jsonb_build_object('state',CASE WHEN saved.command_type='finance.close_cost_review.retire' THEN 'retired' ELSE 'committed' END,'receipt',r);
END $lookup$;
REVOKE ALL ON FUNCTION crest_commands.lookup_fictional_close_cost_review(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,text,uuid) FROM PUBLIC;
CREATE FUNCTION crest_commands.save_fictional_close_cost_review(credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,epoch uuid,operation uuid,body jsonb) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on SET datestyle='ISO, YMD' AS $save$
DECLARE inventory jsonb;item jsonb;prior jsonb;receipt jsonb;digest text;saved crest_private.operations;claimed uuid;audit uuid:=gen_random_uuid();sequence bigint;
BEGIN
 IF operation IS NULL OR jsonb_typeof(body) IS DISTINCT FROM 'object' OR octet_length(body::text)>16384 OR NOT body?&ARRAY['periodId','periodGeneration','itemKind','itemId','sourceSha256','expectedPreviousOperationId','decision','evidence','reason'] OR body-ARRAY['periodId','periodGeneration','itemKind','itemId','sourceSha256','expectedPreviousOperationId','decision','evidence','reason']<>'{}'::jsonb OR jsonb_typeof(body->'periodId') IS DISTINCT FROM 'string' OR body->>'periodId'!~'^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$' OR jsonb_typeof(body->'itemId') IS DISTINCT FROM 'string' OR body->>'itemId'!~'^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$' OR body->>'itemKind' IS NULL OR body->>'itemKind' NOT IN('expense_draft','supplier_bill_draft') OR jsonb_typeof(body->'periodGeneration') IS DISTINCT FROM 'string' OR body->>'periodGeneration'!~'^(0|[1-9][0-9]{0,18})$' OR(body->>'periodGeneration')::numeric>9223372036854775806 OR(body->>'periodGeneration')::numeric%2<>0 OR jsonb_typeof(body->'sourceSha256') IS DISTINCT FROM 'string' OR body->>'sourceSha256'!~'^[a-f0-9]{64}$' OR body->>'decision' IS NULL OR body->>'decision' NOT IN('reviewed','disclose_for_qualified_close') OR crest_private.opening_worksheet_note(body->'reason') IS NOT TRUE OR crest_private.opening_worksheet_document(body->'evidence') IS NOT TRUE OR(body->'expectedPreviousOperationId'<>'null'::jsonb AND(jsonb_typeof(body->'expectedPreviousOperationId') IS DISTINCT FROM 'string' OR body->>'expectedPreviousOperationId'!~'^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$')) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CLOSE_COST_INPUT_REQUIRED';END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id',operation::text,true);
 IF NOT EXISTS(SELECT FROM crest.memberships m WHERE(m.business_id,m.actor_id,m.role,m.active)=(business,actor,'owner',true)) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='CLOSE_COST_OWNER_REQUIRED';END IF;
 PERFORM id FROM crest_private.finance_controls WHERE business_id=business FOR UPDATE;IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='FINANCE_ACCOUNT_SETUP_REQUIRED';END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);digest:=encode(sha256(convert_to(jsonb_build_array('finance.close_cost_review.save',1,business,actor,epoch,body)::text,'UTF8')),'hex');
 SELECT * INTO saved FROM crest_private.operations o WHERE o.business_id=business AND o.operation_id=$10;
 IF FOUND THEN IF(saved.command_type,saved.state,saved.actor_id,saved.recovery_epoch,saved.payload_hash) IS DISTINCT FROM('finance.close_cost_review.save'::text,'committed'::text,actor,epoch,digest) THEN RETURN jsonb_build_object('state','conflict','reason','operation');END IF;RETURN jsonb_build_object('state','committed','receipt',crest_private.close_cost_review_receipt(business,operation));END IF;
 inventory:=crest_commands.read_fictional_period_close_cost_inventory($1,$2,$3,$4,$5,$6,$7,$8,(body->>'periodId')::uuid,(body->>'periodGeneration')::bigint);
 IF inventory->>'periodState'<>'open' OR inventory->>'sourceSha256'<>body->>'sourceSha256' THEN RETURN jsonb_build_object('state','conflict','reason','source');END IF;
 SELECT x->'item' INTO item FROM jsonb_array_elements(crest_private.close_cost_pending_items(inventory)) x WHERE x->>'itemKind'=body->>'itemKind' AND x->>'itemId'=body->>'itemId';IF item IS NULL THEN RETURN jsonb_build_object('state','conflict','reason','source');END IF;
 SELECT o.result INTO prior FROM crest_private.operations o WHERE o.business_id=business AND o.command_type='finance.close_cost_review.save' AND o.state='committed' AND(o.result->>'periodId',o.result->>'itemKind',o.result->>'itemId')=(body->>'periodId',body->>'itemKind',body->>'itemId') ORDER BY(o.result->>'reviewSequence')::bigint DESC LIMIT 1;
 IF prior->>'operationId' IS DISTINCT FROM body->>'expectedPreviousOperationId' THEN RETURN jsonb_build_object('state','conflict','reason','revision');END IF;
 IF(prior->>'reviewSequence')::numeric>=9223372036854775807 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='CLOSE_COST_CAPACITY_REQUIRED';END IF;sequence:=coalesce((prior->>'reviewSequence')::bigint,0)+1;
 INSERT INTO crest_private.operations(business_id,operation_id,actor_id,command_type,schema_version,recovery_epoch,payload_hash,created_by,origin) VALUES(business,operation,actor,'finance.close_cost_review.save',1,epoch,digest,actor,'manual') ON CONFLICT(business_id,operation_id) DO NOTHING RETURNING id INTO claimed;IF claimed IS NULL THEN RETURN jsonb_build_object('state','conflict','reason','operation');END IF;
 receipt:=jsonb_build_object('schemaVersion',1,'profile','crest.period-close-cost-review.v1','businessId',business,'operationId',operation,'recoveryEpoch',epoch,'periodId',body->>'periodId','periodGeneration',body->>'periodGeneration','scope',jsonb_build_object('startsOn',inventory->>'startsOn','throughOn',inventory->>'throughOn','timeZone',inventory->>'timeZone','openingBoundary',inventory->'openingBoundary'),'itemKind',body->>'itemKind','itemId',body->>'itemId','reviewSequence',sequence::text,'previousOperationId',body->'expectedPreviousOperationId','sourceSha256',body->>'sourceSha256','decision',body->>'decision','item',item,'evidence',body->'evidence','reason',body->>'reason','auditEventId',audit,'actorId',actor,'recordedAt',to_char(clock_timestamp() AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),'financialPostingAuthorized',false,'lockAuthorized',false);IF octet_length(receipt::text)>65536 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='CLOSE_COST_CAPACITY_REQUIRED';END IF;
 INSERT INTO crest_private.audit_events(id,business_id,operation_id,actor_id,created_by,entity_kind,entity_id,entity_version,action,reason,delta,origin) VALUES(audit,business,operation,actor,actor,'period_close_cost_reviews',operation,1,'review',body->>'reason',jsonb_build_object('schemaVersion',1,'before',NULL,'after',receipt),'manual');UPDATE crest_private.operations o SET state='committed',result_schema_version=1,result=receipt WHERE o.business_id=business AND o.operation_id=$10;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);RETURN jsonb_build_object('state','committed','receipt',receipt);
END $save$;
REVOKE ALL ON FUNCTION crest_commands.save_fictional_close_cost_review(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,jsonb) FROM PUBLIC;
CREATE FUNCTION crest_commands.retire_fictional_close_cost_review(credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,review_epoch uuid,original_epoch uuid,operation uuid,period uuid,kind text,item uuid,reason text) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $retire$
DECLARE original jsonb;receipt jsonb;claimed uuid;audit uuid:=gen_random_uuid();digest text;
BEGIN
 IF reason IS NULL OR char_length(reason) NOT BETWEEN 1 AND 1000 OR reason<>btrim(reason) OR reason~'[[:cntrl:]]' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CLOSE_COST_INPUT_REQUIRED';END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id',operation::text,true);
 IF NOT EXISTS(SELECT FROM crest.memberships m WHERE(m.business_id,m.actor_id,m.role,m.active)=(business,actor,'owner',true)) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='CLOSE_COST_OWNER_REQUIRED';END IF;
 PERFORM id FROM crest_private.finance_controls WHERE business_id=business FOR UPDATE;IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='FINANCE_ACCOUNT_SETUP_REQUIRED';END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);original:=crest_commands.lookup_fictional_close_cost_review($1,$2,$3,$4,$5,$6,$7,$8,$10,$11,$12,$13,$14);IF original->>'state' IN('committed','retired') THEN RETURN original;END IF;
 IF EXISTS(SELECT FROM crest_private.operations o WHERE o.business_id=business AND o.operation_id=$11) THEN RETURN jsonb_build_object('state','review_required');END IF;
 receipt:=jsonb_build_object('schemaVersion',1,'profile','crest.period-close-cost-review-retirement.v1','businessId',business,'operationId',operation,'originalEpoch',original_epoch,'reviewEpoch',review_epoch,'periodId',period,'itemKind',kind,'itemId',item,'reason',reason,'auditEventId',audit);digest:=encode(sha256(convert_to(jsonb_build_array('finance.close_cost_review.retire',1,business,actor,review_epoch,original_epoch,operation,period,kind,item,reason)::text,'UTF8')),'hex');
 INSERT INTO crest_private.operations(business_id,operation_id,actor_id,command_type,schema_version,recovery_epoch,payload_hash,created_by,origin) VALUES(business,operation,actor,'finance.close_cost_review.retire',1,review_epoch,digest,actor,'manual') ON CONFLICT(business_id,operation_id) DO NOTHING RETURNING id INTO claimed;IF claimed IS NULL THEN RETURN crest_commands.lookup_fictional_close_cost_review($1,$2,$3,$4,$5,$6,$7,$8,$10,$11,$12,$13,$14);END IF;
 INSERT INTO crest_private.audit_events(id,business_id,operation_id,actor_id,created_by,entity_kind,entity_id,entity_version,action,reason,delta,origin) VALUES(audit,business,operation,actor,actor,'period_close_cost_reviews',operation,1,'retire',reason,jsonb_build_object('schemaVersion',1,'before',NULL,'after',receipt),'manual');UPDATE crest_private.operations o SET state='committed',result_schema_version=1,result=receipt WHERE o.business_id=business AND o.operation_id=$11;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);RETURN jsonb_build_object('state','retired','receipt',receipt);
END $retire$;
REVOKE ALL ON FUNCTION crest_commands.retire_fictional_close_cost_review(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,text,uuid,text) FROM PUBLIC;
CREATE FUNCTION crest_commands.read_fictional_close_cost_reviews(credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,period uuid,generation bigint) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $register$
DECLARE inventory jsonb;item jsonb;latest jsonb;result_rows jsonb:='[]';current_source boolean;body jsonb;
BEGIN
 inventory:=crest_commands.read_fictional_period_close_cost_inventory($1,$2,$3,$4,$5,$6,$7,$8,$9,$10);
 FOR item IN SELECT value FROM jsonb_array_elements(crest_private.close_cost_pending_items(inventory)) LOOP
  latest:=NULL;SELECT crest_private.close_cost_review_receipt(business,o.operation_id) INTO latest FROM crest_private.operations o WHERE o.business_id=business AND o.command_type='finance.close_cost_review.save' AND o.state='committed' AND(o.result->>'periodId',o.result->>'itemKind',o.result->>'itemId')=(period::text,item->>'itemKind',item->>'itemId') ORDER BY(o.result->>'reviewSequence')::bigint DESC LIMIT 1;
  current_source:=coalesce(latest->>'periodGeneration'=generation::text AND latest->>'sourceSha256'=inventory->>'sourceSha256' AND latest->'item'=item->'item',false);
  result_rows:=result_rows||jsonb_build_array(jsonb_build_object('itemKind',item->>'itemKind','itemId',item->>'itemId','itemOperationId',item->'item'->>'operationId','reviewOperationId',latest->>'operationId','reviewSequence',coalesce(latest->>'reviewSequence','0'),'decision',latest->>'decision','reviewGeneration',latest->>'periodGeneration','reviewSourceSha256',latest->>'sourceSha256','reviewItemOperationId',latest->'item'->>'operationId','sourceCurrent',current_source,'disclosureApproved',coalesce(current_source AND latest->>'decision'='disclose_for_qualified_close',false)));
 END LOOP;
 body:=jsonb_build_object('profile','crest.period-close-cost-reviews.v1','businessId',business,'periodId',period,'periodGeneration',generation::text,'costSourceSha256',inventory->>'sourceSha256','rows',result_rows,'qualifiedDisclosuresComplete',NOT EXISTS(SELECT FROM jsonb_array_elements(result_rows) x WHERE x->>'disclosureApproved'<>'true'),'completeExceptionInventory',false,'lockAuthorized',false);
 IF octet_length(body::text)>16777216 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='CLOSE_COST_CAPACITY_REQUIRED';END IF;PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);RETURN body||jsonb_build_object('sourceSha256',encode(sha256(convert_to(body::text,'UTF8')),'hex'));
END $register$;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_close_cost_reviews(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;

-- Next exact component: period_close_cost_cutover167
-- Held167: approved opening cutoff applies to costs in every month.
-- Retain original v1 collectors/receipts. No normal runtime grants or posting authority.
RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.read_fictional_period_close_cost_inventory_v2(
 credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,requested_period uuid,expected_generation bigint
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on SET timezone='UTC' SET datestyle='ISO, YMD' AS $costs$
DECLARE inventory jsonb;opening jsonb;receipt jsonb;body jsonb;
 saved_actor text:=current_setting('crest.actor_id',true);saved_operation text:=current_setting('crest.operation_id',true);
BEGIN
 -- Take UPDATE finance fence first; opening status takes SHARE on the same row.
 inventory:=crest_commands.read_fictional_period_close_cost_inventory($1,$2,$3,$4,$5,$6,$7,$8,$9,$10);
 opening:=crest_commands.read_fictional_opening_journal_status($1,$2,$3,$4,$5,$6,$7,$8);
 -- The status reader clears mutation context; an enclosing review writer still
 -- needs its original actor/operation binding for immutable operation/audit RLS.
 PERFORM set_config('crest.actor_id',coalesce(saved_actor,''),true),set_config('crest.operation_id',coalesce(saved_operation,''),true);
 IF opening->>'state' IS DISTINCT FROM 'recorded' THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLOSE_COST_OPENING_REQUIRED';END IF;
 receipt:=opening->'receipt';
 IF (receipt->>'cutoverOn')::date>(inventory->>'startsOn')::date OR receipt->>'timeZone' IS DISTINCT FROM inventory->>'timeZone' OR ((inventory->>'openingBoundary')::boolean AND receipt->>'cutoverOn' IS DISTINCT FROM inventory->>'startsOn') THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLOSE_COST_OPENING_SCOPE_REQUIRED';END IF;
 body:=(inventory-'sourceSha256')||jsonb_build_object('profile','crest.period-close-cost-inventory.v2','approvedCutover',jsonb_build_object('cutoverId',receipt->>'cutoverId','approvalId',receipt->>'approvalId','cutoverOn',receipt->>'cutoverOn','timeZone',receipt->>'timeZone'));
 RETURN body||jsonb_build_object('sourceSha256',encode(sha256(convert_to(body::text,'UTF8')),'hex'));
END $costs$;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_period_close_cost_inventory_v2(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
-- Exact body guards retain owners, ACLs, original receipt interpretation and lineage.
DO $upgrade$
DECLARE item record;routine regprocedure;definition text;source text;
BEGIN
 IF (SELECT count(*) FROM supabase_migrations.schema_migrations)<>166 OR NOT EXISTS(SELECT FROM supabase_migrations.schema_migrations WHERE version='20270526185000' AND name='owner_custody_interval_history') THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLOSE_COST_CUTOVER_BASE_REQUIRED';END IF;
 FOR item IN SELECT * FROM(VALUES
 ('crest_private.close_cost_pending_items(jsonb)','22a7a96f1b95256d9df42aa9c968cd21e91c1b9b0963852f428fb879b9d055af'),
 ('crest_commands.save_fictional_close_cost_review(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,jsonb)','fbd3a5ef0680aa5d02e922dc06d9c7991fbc9b9f208047436a935bd2719f5d92'),
 ('crest_commands.read_fictional_close_cost_reviews(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint)','a31d760717f57129b874604900b34d22230b4b0d683ad6c09beac91fb5e30ab7')
 ) expected(signature,digest) LOOP
  routine:=item.signature::regprocedure;
  SELECT replace(prosrc,E'\r\n',E'\n'),pg_get_functiondef(oid) INTO STRICT source,definition FROM pg_proc WHERE oid=routine;
  IF encode(sha256(convert_to(source,'UTF8')),'hex')<>item.digest THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLOSE_COST_CUTOVER_SOURCE_REQUIRED';END IF;
  IF item.signature='crest_private.close_cost_pending_items(jsonb)' THEN
   definition:=replace(definition,'NOT(wire->>''openingBoundary'')::boolean OR e.value->''payload''->>''paidOn''>=wire->>''startsOn''','e.value->''payload''->>''paidOn''>=coalesce(wire->''approvedCutover''->>''cutoverOn'',CASE WHEN(wire->>''openingBoundary'')::boolean THEN wire->>''startsOn'' ELSE ''0001-01-01'' END)');
   definition:=replace(definition,'NOT(wire->>''openingBoundary'')::boolean OR b.value->''payload''->>''incurredOn''>=wire->>''startsOn''','b.value->''payload''->>''incurredOn''>=coalesce(wire->''approvedCutover''->>''cutoverOn'',CASE WHEN(wire->>''openingBoundary'')::boolean THEN wire->>''startsOn'' ELSE ''0001-01-01'' END)');
  ELSE
   definition:=replace(definition,'crest_commands.read_fictional_period_close_cost_inventory(','crest_commands.read_fictional_period_close_cost_inventory_v2(');
  END IF;
  EXECUTE definition;
 END LOOP;
END $upgrade$;

-- Next exact component: period_close_suspense167
-- Held167 explicit suspense/unidentified-money ledger inventory. No posting or close authority.
RESET ROLE;
DO $base$ BEGIN
 IF (SELECT count(*) FROM supabase_migrations.schema_migrations)<>166 OR NOT EXISTS(SELECT FROM supabase_migrations.schema_migrations WHERE version='20270526185000' AND name='owner_custody_interval_history') THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLOSE_SUSPENSE_BASE_REQUIRED';END IF;
END $base$;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.read_fictional_period_close_suspense_inventory(
 credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,requested_period uuid,expected_generation bigint
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on SET timezone='UTC' SET datestyle='ISO, YMD' AS $inventory$
DECLARE auth jsonb;period crest.accounting_periods;generation bigint;rows jsonb;body jsonb;
BEGIN
 IF requested_period IS NULL OR expected_generation IS NULL OR expected_generation<0 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='PERIOD_CLOSE_INPUT_REQUIRED';END IF;
 auth:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);PERFORM set_config('crest.business_id',business::text,true);
 PERFORM id FROM crest_private.finance_controls WHERE business_id=business FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_NOT_READY';END IF;
 SELECT p.* INTO period FROM crest.accounting_periods p WHERE p.business_id=business AND p.id=requested_period;
 IF NOT FOUND OR period.time_zone IS DISTINCT FROM auth->>'timezone' THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='PERIOD_CLOSE_SCOPE_REQUIRED';END IF;
 SELECT coalesce(max(l.generation),0) INTO generation FROM crest.accounting_period_locks l WHERE l.business_id=business AND l.period_id=requested_period;
 IF generation<>expected_generation THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='PERIOD_CLOSE_GENERATION_CONFLICT';END IF;
 -- No active/creation-date filter: archived or renamed accounts cannot hide history.
 WITH accounts AS MATERIALIZED(SELECT a.id,a.code,a.account_type,a.normal_side,a.control_kind,a.report_role,v.name,v.active,v.version FROM crest.accounts a JOIN LATERAL(SELECT r.name,r.active,r.version FROM crest.account_versions r WHERE(r.business_id,r.account_id)=(a.business_id,a.id) ORDER BY r.version DESC LIMIT 1)v ON true WHERE a.business_id=business AND a.control_kind IN('suspense_outflow','unidentified_inflow')),
 lines AS MATERIALIZED(SELECT l.id,l.account_id,j.event_id,e.effective_on,l.debit_cents,l.credit_cents FROM crest.journal_lines l JOIN accounts a ON a.id=l.account_id JOIN crest.journal_entries j ON(j.business_id,j.id)=(l.business_id,l.entry_id) JOIN crest.financial_events e ON(e.business_id,e.id)=(j.business_id,j.event_id) WHERE l.business_id=business AND e.effective_on<=period.through_on)
 SELECT coalesce(jsonb_agg(jsonb_build_object('accountId',a.id,'code',a.code,'name',a.name,'accountType',a.account_type,'normalSide',a.normal_side,'controlKind',a.control_kind,'reportRole',a.report_role,'active',a.active,'version',a.version::text,'netDebitCents',coalesce((SELECT sum(l.debit_cents::numeric-l.credit_cents) FROM lines l WHERE l.account_id=a.id),0)::text,'lines',coalesce((SELECT jsonb_agg(jsonb_build_object('lineId',l.id,'eventId',l.event_id,'effectiveOn',l.effective_on,'debitCents',l.debit_cents::text,'creditCents',l.credit_cents::text) ORDER BY l.effective_on,l.id) FROM lines l WHERE l.account_id=a.id),'[]'::jsonb)) ORDER BY a.id),'[]'::jsonb) INTO rows FROM accounts a;
 IF jsonb_array_length(rows)>512 OR (SELECT coalesce(sum(jsonb_array_length(r->'lines')),0) FROM jsonb_array_elements(rows)r)>2000 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='CLOSE_SUSPENSE_CAPACITY_REQUIRED';END IF;
 body:=jsonb_build_object('profile','crest.period-close-suspense-inventory.v1','businessId',business,'periodId',period.id,'periodGeneration',generation::text,'periodState',CASE WHEN generation%2=1 THEN 'locked' ELSE 'open' END,'startsOn',period.starts_on,'throughOn',period.through_on,'timeZone',period.time_zone,'rows',rows,'knownSuspenseAccountsRead',true,'typedResolutionSupported',false,'completeExceptionInventory',false,'lockAuthorized',false,'lockPerformed',false);
 IF octet_length(body::text)>1048000 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='CLOSE_SUSPENSE_CAPACITY_REQUIRED';END IF;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 RETURN body||jsonb_build_object('sourceSha256',encode(sha256(convert_to(body::text,'UTF8')),'hex'));
END $inventory$;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_period_close_suspense_inventory(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;

-- Next exact component: period_close_cost_duplicates167
-- Held167 known cost duplicate sources and receipt/close serialization.
RESET ROLE;
DO $base$ BEGIN
 IF (SELECT count(*) FROM supabase_migrations.schema_migrations)<>166 OR to_regprocedure('crest_commands.read_fictional_period_close_cost_inventory_v2(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint)') IS NULL THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLOSE_DUPLICATE_BASE_REQUIRED';END IF;
END $base$;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_private.lock_period_close_receipt_source(business uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $fence$
BEGIN
 IF business IS NULL OR business::text IS DISTINCT FROM current_setting('crest.business_id',true) OR nullif(current_setting('crest.actor_id',true),'') IS NULL THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='CLOSE_RECEIPT_SCOPE_REQUIRED';END IF;
 -- Pre-finance recording remains possible with no control row.
 PERFORM id FROM crest_private.finance_controls WHERE business_id=business FOR UPDATE;
END $fence$;
REVOKE ALL ON FUNCTION crest_private.lock_period_close_receipt_source(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.lock_period_close_receipt_source(uuid) TO crest_expense_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_account_owner;
DO $upgrade$
DECLARE item record;routine regprocedure;source text;definition text;anchor text;
BEGIN
 FOR item IN SELECT * FROM(VALUES
 ('crest_commands.reserve_expense_receipt(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,bigint,text,integer)','1852190ca87d6dde1a6fe84c360e9a9014955c839fc847a1e1d73e90e13a7117'),
 ('crest_commands.check_expense_receipt_writable(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid)','4c95ab354845b9fa1f2c090a3aa57e4755207ec0632b6729363611943e97edbd')
 ) expected(signature,digest) LOOP
  routine:=item.signature::regprocedure;
  SELECT replace(prosrc,E'\r\n',E'\n'),pg_get_functiondef(oid) INTO STRICT source,definition FROM pg_proc WHERE oid=routine;
  IF encode(sha256(convert_to(source,'UTF8')),'hex')<>item.digest THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLOSE_RECEIPT_SOURCE_REQUIRED';END IF;
  IF item.signature LIKE 'crest_commands.reserve_expense_receipt(%' THEN anchor:=' body:=jsonb_build_object(''expenseId''';
  ELSE anchor:=' SELECT * INTO r FROM crest.expense_receipt_revisions';END IF;
  IF position(anchor IN definition)=0 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLOSE_RECEIPT_ANCHOR_REQUIRED';END IF;
  EXECUTE replace(definition,anchor,' PERFORM crest_private.lock_period_close_receipt_source(requested_business);'||E'\n'||anchor);
 END LOOP;
END $upgrade$;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.read_fictional_period_close_cost_duplicates(
 credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,requested_period uuid,expected_generation bigint
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on SET timezone='UTC' SET datestyle='ISO, YMD' AS $duplicates$
DECLARE costs jsonb;receipts jsonb;body jsonb;
BEGIN
 costs:=crest_commands.read_fictional_period_close_cost_inventory_v2($1,$2,$3,$4,$5,$6,$7,$8,$9,$10);
 SELECT coalesce(jsonb_agg(jsonb_build_object('receiptVersion',r.revision::text,'operationId',r.operation_id,'actorId',r.actor_id,'recordedAt',to_char(r.recorded_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),'reservation',r.reservation,'candidate',r.candidate) ORDER BY r.receipt_id,r.revision),'[]'::jsonb) INTO receipts FROM crest.expense_receipt_revisions r WHERE r.business_id=business AND EXISTS(SELECT FROM jsonb_array_elements(costs->'expenseRevisions')e WHERE e->>'expenseId'=r.expense_id::text);
 IF jsonb_array_length(receipts)>2000 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='CLOSE_DUPLICATE_CAPACITY_REQUIRED';END IF;
 body:=jsonb_build_object('profile','crest.period-close-cost-duplicates.v1','businessId',business,'periodId',requested_period,'periodGeneration',expected_generation::text,'costSourceSha256',costs->>'sourceSha256','receiptRevisions',receipts,'knownCostDuplicateSourcesRead',true,'completeDuplicateInventory',false,'completeExceptionInventory',false,'lockAuthorized',false);
 IF octet_length(body::text)>1048000 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='CLOSE_DUPLICATE_CAPACITY_REQUIRED';END IF;
 RETURN body||jsonb_build_object('sourceSha256',encode(sha256(convert_to(body::text,'UTF8')),'hex'));
END $duplicates$;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_period_close_cost_duplicates(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;

-- Next exact component: period_close_duplicate_groups167
-- Held167 authoritative known cost duplicate groups for retained owner decisions.
RESET ROLE;
DO $base$ BEGIN
 IF (SELECT count(*) FROM supabase_migrations.schema_migrations)<>166 OR to_regprocedure('crest_commands.read_fictional_period_close_cost_duplicates(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint)') IS NULL THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLOSE_DUPLICATE_GROUP_BASE_REQUIRED';END IF;
END $base$;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_private.close_cost_duplicate_groups(costs jsonb,duplicates jsonb) RETURNS jsonb LANGUAGE plpgsql IMMUTABLE SET search_path=pg_catalog,pg_temp AS $groups$
DECLARE result jsonb;
BEGIN
 IF costs->>'profile' IS DISTINCT FROM 'crest.period-close-cost-inventory.v2' OR duplicates->>'profile' IS DISTINCT FROM 'crest.period-close-cost-duplicates.v1' OR duplicates->>'businessId' IS DISTINCT FROM costs->>'businessId' OR duplicates->>'periodId' IS DISTINCT FROM costs->>'periodId' OR duplicates->>'periodGeneration' IS DISTINCT FROM costs->>'periodGeneration' OR duplicates->>'costSourceSha256' IS DISTINCT FROM costs->>'sourceSha256' THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLOSE_DUPLICATE_GROUP_SCOPE_REQUIRED';END IF;
 WITH expense_versions AS MATERIALIZED(SELECT value AS fact FROM jsonb_array_elements(costs->'expenseRevisions')),
 expense_heads AS(SELECT DISTINCT ON(fact->>'expenseId') fact FROM expense_versions ORDER BY fact->>'expenseId',(fact->>'revision')::bigint DESC),
 expense_facts AS(SELECT h.fact->>'expenseId' AS id,coalesce((SELECT v.fact FROM jsonb_array_elements(costs->'postedExpenses')p JOIN expense_versions v ON(v.fact->>'expenseId',v.fact->>'revision')=(p->>'expenseId',p->>'revision') WHERE p->>'expenseId'=h.fact->>'expenseId' AND p->>'paidOn'<=costs->>'throughOn'),h.fact) AS fact,EXISTS(SELECT FROM jsonb_array_elements(costs->'postedExpenses')p WHERE p->>'expenseId'=h.fact->>'expenseId' AND p->>'paidOn'<=costs->>'throughOn') AS posted FROM expense_heads h),
 receipt_heads AS(SELECT DISTINCT ON(value->'reservation'->>'receiptId') value AS receipt FROM jsonb_array_elements(duplicates->'receiptRevisions') ORDER BY value->'reservation'->>'receiptId',(value->>'receiptVersion')::bigint DESC),
 file_facts AS(SELECT r.receipt->'candidate'->'source'->>'sha256' AS sha,r.receipt->'reservation'->>'receiptId' AS receipt_id,e.id,e.fact,e.posted FROM receipt_heads r JOIN expense_facts e ON e.id=r.receipt->'reservation'->>'expenseId' WHERE r.receipt->'candidate'->'source'->>'sha256' IS NOT NULL AND e.fact->'payload'->>'voided'='false' AND e.fact->'payload'->>'paidOn'<=costs->>'throughOn'),
 file_members AS(SELECT sha,id,min(receipt_id COLLATE "C") AS minimum_receipt,jsonb_build_object('sourceId',id,'revision',fact->>'revision','operationId',fact->>'operationId','on',fact->'payload'->>'paidOn','amountCents',fact->'payload'->>'amountCents','description',fact->'payload'->>'description','posted',posted,'receiptIds',jsonb_agg(receipt_id ORDER BY receipt_id COLLATE "C")) AS member FROM file_facts GROUP BY sha,id,fact,posted),
 file_groups AS(SELECT jsonb_build_object('id',min(minimum_receipt COLLATE "C"),'kind','receipt_file','sourceSha256',sha,'vendor',NULL,'documentReference',NULL,'members',jsonb_agg(member ORDER BY id COLLATE "C")) AS candidate FROM file_members GROUP BY sha HAVING count(*)>1),
 bill_versions AS MATERIALIZED(SELECT value AS fact FROM jsonb_array_elements(costs->'billRevisions')),
 bill_heads AS(SELECT DISTINCT ON(fact->>'billId') fact FROM bill_versions ORDER BY fact->>'billId',(fact->>'revision')::bigint DESC),
 bill_facts AS(SELECT h.fact->>'billId' AS id,coalesce((SELECT v.fact FROM jsonb_array_elements(costs->'postedBills')p JOIN bill_versions v ON(v.fact->>'billId',v.fact->>'revision')=(p->>'billId',p->>'revision') WHERE p->>'billId'=h.fact->>'billId' AND p->>'incurredOn'<=costs->>'throughOn'),h.fact) AS fact,EXISTS(SELECT FROM jsonb_array_elements(costs->'postedBills')p WHERE p->>'billId'=h.fact->>'billId' AND p->>'incurredOn'<=costs->>'throughOn') AS posted FROM bill_heads h),
 bill_members AS(SELECT id,fact->'payload'->>'vendor' COLLATE "C" AS vendor,fact->'payload'->>'documentReference' COLLATE "C" AS document,jsonb_build_object('sourceId',id,'revision',fact->>'revision','operationId',fact->>'operationId','on',fact->'payload'->>'incurredOn','amountCents',fact->'payload'->>'grossCents','description',fact->'payload'->>'purpose','posted',posted,'receiptIds','[]'::jsonb) AS member FROM bill_facts WHERE fact->'payload'->>'incurredOn'<=costs->>'throughOn' AND fact->'payload'->>'vendor' IS NOT NULL AND fact->'payload'->>'documentReference' IS NOT NULL),
 bill_groups AS(SELECT jsonb_build_object('id',min(id COLLATE "C"),'kind','supplier_document','sourceSha256',NULL,'vendor',vendor,'documentReference',document,'members',jsonb_agg(member ORDER BY id COLLATE "C")) AS candidate FROM bill_members GROUP BY vendor,document HAVING count(*)>1),
 candidates AS(SELECT candidate FROM file_groups UNION ALL SELECT candidate FROM bill_groups)
 SELECT coalesce(jsonb_agg(candidate ORDER BY(candidate->>'id') COLLATE "C"),'[]'::jsonb) INTO result FROM candidates;
 IF jsonb_array_length(result)>1000 OR (SELECT count(DISTINCT value->>'id') FROM jsonb_array_elements(result))<>jsonb_array_length(result) OR octet_length(result::text)>1048000 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='CLOSE_DUPLICATE_GROUP_CAPACITY_REQUIRED';END IF;
 RETURN result;
END $groups$;
REVOKE ALL ON FUNCTION crest_private.close_cost_duplicate_groups(jsonb,jsonb) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_account_owner;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.read_fictional_period_close_cost_duplicate_groups(
 credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,requested_period uuid,expected_generation bigint
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on SET timezone='UTC' SET datestyle='ISO, YMD' AS $read$
DECLARE costs jsonb;duplicates jsonb;groups jsonb;body jsonb;
BEGIN
 -- Existing collectors acquire UPDATE before any shared-only opening readers.
 costs:=crest_commands.read_fictional_period_close_cost_inventory_v2($1,$2,$3,$4,$5,$6,$7,$8,$9,$10);
 duplicates:=crest_commands.read_fictional_period_close_cost_duplicates($1,$2,$3,$4,$5,$6,$7,$8,$9,$10);
 groups:=crest_private.close_cost_duplicate_groups(costs,duplicates);
 body:=jsonb_build_object('profile','crest.period-close-cost-duplicate-groups.v1','businessId',business,'periodId',requested_period,'periodGeneration',expected_generation::text,'costSourceSha256',costs->>'sourceSha256','duplicateSourceSha256',duplicates->>'sourceSha256','groups',groups,'completeDuplicateInventory',false,'completeExceptionInventory',false,'reviewRecorded',false,'lockAuthorized',false);
 IF octet_length(body::text)>1048000 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='CLOSE_DUPLICATE_GROUP_CAPACITY_REQUIRED';END IF;
 RETURN body||jsonb_build_object('sourceSha256',encode(sha256(convert_to(body::text,'UTF8')),'hex'));
END $read$;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_period_close_cost_duplicate_groups(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;

-- Next exact component: period_close_duplicate_reviews167
-- Held167 immutable duplicate-cost classification decisions. No money effect.
RESET ROLE;
DO $base$ BEGIN
 IF (SELECT count(*) FROM supabase_migrations.schema_migrations)<>166 OR to_regprocedure('crest_commands.read_fictional_period_close_cost_duplicate_groups(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint)') IS NULL OR to_regprocedure('crest_private.close_cost_original_item(uuid,text,uuid,bigint)') IS NULL THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLOSE_DUPLICATE_REVIEW_BASE_REQUIRED';END IF;
END $base$;
SET LOCAL ROLE crest_schema_owner;
CREATE POLICY close_duplicate_operation_read ON crest_private.operations FOR SELECT TO crest_finance_account_owner USING(command_type IN('finance.close_duplicate_review.save','finance.close_duplicate_review.retire') AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid);
CREATE POLICY close_duplicate_operation_claim ON crest_private.operations FOR INSERT TO crest_finance_account_owner WITH CHECK(command_type IN('finance.close_duplicate_review.save','finance.close_duplicate_review.retire') AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND created_by=actor_id AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND schema_version=1 AND state='pending' AND origin='manual' AND import_row_id IS NULL);
CREATE POLICY close_duplicate_operation_finish ON crest_private.operations FOR UPDATE TO crest_finance_account_owner USING(command_type IN('finance.close_duplicate_review.save','finance.close_duplicate_review.retire') AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND state='pending') WITH CHECK(command_type IN('finance.close_duplicate_review.save','finance.close_duplicate_review.retire') AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND state='committed' AND result_schema_version=1);
CREATE POLICY close_duplicate_operation_integrity ON crest_private.operations FOR SELECT TO crest_finance_integrity_owner USING(command_type IN('finance.close_duplicate_review.save','finance.close_duplicate_review.retire'));
CREATE POLICY close_duplicate_audit_integrity ON crest_private.audit_events FOR SELECT TO crest_finance_integrity_owner USING(entity_kind='period_close_duplicate_reviews');
CREATE POLICY close_duplicate_audit_append ON crest_private.audit_events FOR INSERT TO crest_finance_account_owner WITH CHECK(entity_kind='period_close_duplicate_reviews' AND entity_id=operation_id AND entity_version=1 AND action IN('review','retire') AND origin='manual' AND import_row_id IS NULL AND reason IS NOT NULL AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND created_by=actor_id AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
CREATE UNIQUE INDEX close_duplicate_review_sequence ON crest_private.operations(business_id,(result->>'periodId'),(result->>'groupId'),((result->>'reviewSequence')::bigint)) WHERE command_type='finance.close_duplicate_review.save' AND state='committed';
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.close_duplicate_original_group(business uuid,reviewed_group jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $group$
DECLARE member jsonb;original jsonb;expected_member jsonb;members jsonb:='[]';receipts jsonb;receipt uuid;first_id text;prior text:='';all_receipts text[]:='{}';kind text:=reviewed_group->>'kind';is_posted boolean;
BEGIN
 IF kind IS NULL OR kind NOT IN('receipt_file','supplier_document') OR jsonb_typeof(reviewed_group->'members') IS DISTINCT FROM 'array' OR jsonb_array_length(reviewed_group->'members') NOT BETWEEN 2 AND 2000 OR octet_length(reviewed_group::text)>60000 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLOSE_DUPLICATE_GROUP_REQUIRED';END IF;
 FOR member IN SELECT value FROM jsonb_array_elements(reviewed_group->'members') LOOP
  IF member->>'sourceId' IS NULL OR member->>'sourceId'<=prior OR jsonb_typeof(member->'posted') IS DISTINCT FROM 'boolean' OR jsonb_typeof(member->'receiptIds') IS DISTINCT FROM 'array' THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLOSE_DUPLICATE_GROUP_REQUIRED';END IF;prior:=member->>'sourceId';is_posted:=(member->>'posted')::boolean;
  original:=crest_private.close_cost_original_item(business,CASE WHEN kind='receipt_file' THEN 'expense_draft' ELSE 'supplier_bill_draft' END,(member->>'sourceId')::uuid,(member->>'revision')::bigint);
  IF original IS NULL THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLOSE_DUPLICATE_GROUP_REQUIRED';END IF;
  IF kind='receipt_file' THEN
   IF original->'payload'->>'voided' IS DISTINCT FROM 'false' OR reviewed_group->>'sourceSha256' IS NULL OR reviewed_group->>'sourceSha256'!~'^[a-f0-9]{64}$' OR jsonb_array_length(member->'receiptIds')<1 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLOSE_DUPLICATE_GROUP_REQUIRED';END IF;
   receipts:='[]';
   FOR receipt IN SELECT value::uuid FROM jsonb_array_elements_text(member->'receiptIds') ORDER BY value COLLATE "C" LOOP
    IF receipt::text=ANY(all_receipts) OR NOT EXISTS(SELECT FROM crest.expense_receipt_revisions r WHERE r.business_id=business AND r.receipt_id=receipt AND r.revision=2 AND r.expense_id=(member->>'sourceId')::uuid AND r.candidate->'source'->>'sha256'=reviewed_group->>'sourceSha256') THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLOSE_DUPLICATE_GROUP_REQUIRED';END IF;
    all_receipts:=array_append(all_receipts,receipt::text);receipts:=receipts||jsonb_build_array(receipt);IF first_id IS NULL OR receipt::text<first_id THEN first_id:=receipt::text;END IF;
   END LOOP;
   IF is_posted AND NOT EXISTS(SELECT FROM crest.posted_expenses p WHERE p.business_id=business AND p.expense_id=(member->>'sourceId')::uuid AND p.expense_revision=(member->>'revision')::bigint) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLOSE_DUPLICATE_GROUP_REQUIRED';END IF;
   expected_member:=jsonb_build_object('sourceId',(member->>'sourceId')::uuid,'revision',original->>'revision','operationId',original->>'operationId','on',original->'payload'->>'paidOn','amountCents',original->'payload'->>'amountCents','description',original->'payload'->>'description','posted',is_posted,'receiptIds',receipts);
  ELSE
   IF original->'payload'->>'vendor' IS NULL OR original->'payload'->>'documentReference' IS NULL OR original->'payload'->>'vendor' IS DISTINCT FROM reviewed_group->>'vendor' OR original->'payload'->>'documentReference' IS DISTINCT FROM reviewed_group->>'documentReference' THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLOSE_DUPLICATE_GROUP_REQUIRED';END IF;
   IF is_posted AND NOT EXISTS(SELECT FROM crest.supplier_payables p WHERE p.business_id=business AND p.bill_id=(member->>'sourceId')::uuid AND p.bill_revision=(member->>'revision')::bigint) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLOSE_DUPLICATE_GROUP_REQUIRED';END IF;
   IF first_id IS NULL THEN first_id:=member->>'sourceId';END IF;
   expected_member:=jsonb_build_object('sourceId',(member->>'sourceId')::uuid,'revision',original->>'revision','operationId',original->>'operationId','on',original->'payload'->>'incurredOn','amountCents',original->'payload'->>'grossCents','description',original->'payload'->>'purpose','posted',is_posted,'receiptIds','[]'::jsonb);
  END IF;
  IF member IS DISTINCT FROM expected_member THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLOSE_DUPLICATE_GROUP_REQUIRED';END IF;members:=members||jsonb_build_array(expected_member);
 END LOOP;
 IF reviewed_group IS DISTINCT FROM jsonb_build_object('id',first_id,'kind',kind,'sourceSha256',CASE WHEN kind='receipt_file' THEN reviewed_group->>'sourceSha256' ELSE NULL END,'vendor',CASE WHEN kind='supplier_document' THEN reviewed_group->>'vendor' ELSE NULL END,'documentReference',CASE WHEN kind='supplier_document' THEN reviewed_group->>'documentReference' ELSE NULL END,'members',members) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLOSE_DUPLICATE_GROUP_REQUIRED';END IF;
 RETURN reviewed_group;
END $group$;
REVOKE ALL ON FUNCTION crest_private.close_duplicate_original_group(uuid,jsonb) FROM PUBLIC;
CREATE FUNCTION crest_private.close_duplicate_review_receipt(business uuid,operation uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on SET datestyle='ISO, YMD' AS $receipt$
DECLARE o record;r jsonb;prior jsonb;p crest.accounting_periods;candidate jsonb;body jsonb;expected jsonb;action_name text;
BEGIN
 SELECT q.command_type,q.state,q.schema_version,q.result_schema_version,q.result,q.actor_id,q.created_by,q.origin,q.import_row_id,q.payload_hash,q.recovery_epoch INTO STRICT o FROM crest_private.operations q WHERE q.business_id=business AND q.operation_id=operation;r:=o.result;
 IF(o.state,o.schema_version,o.result_schema_version,o.created_by,o.origin) IS DISTINCT FROM('committed'::text,1,1,o.actor_id,'manual'::text) OR o.import_row_id IS NOT NULL OR jsonb_typeof(r) IS DISTINCT FROM 'object' OR r->>'periodId' IS NULL OR r->>'groupId' IS NULL OR r->>'auditEventId' IS NULL OR r->>'reason' IS NULL OR char_length(r->>'reason') NOT BETWEEN 1 AND 1000 OR r->>'reason'<>btrim(r->>'reason') OR r->>'reason'~'[[:cntrl:]]' THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLOSE_DUPLICATE_HISTORY_REQUIRED';END IF;
 IF o.command_type='finance.close_duplicate_review.save' THEN
  SELECT * INTO STRICT p FROM crest.accounting_periods WHERE business_id=business AND id=(r->>'periodId')::uuid;candidate:=crest_private.close_duplicate_original_group(business,r->'group');
  IF candidate->>'id' IS DISTINCT FROM r->>'groupId' OR EXISTS(SELECT FROM jsonb_array_elements(candidate->'members')m WHERE(m->>'on')::date>p.through_on) OR jsonb_typeof(r->'periodGeneration') IS DISTINCT FROM 'string' OR r->>'periodGeneration'!~'^(0|[1-9][0-9]{0,18})$' OR(r->>'periodGeneration')::numeric>9223372036854775806 OR(r->>'periodGeneration')::numeric%2<>0 OR jsonb_typeof(r->'reviewSequence') IS DISTINCT FROM 'string' OR r->>'reviewSequence'!~'^[1-9][0-9]{0,18}$' OR(r->>'reviewSequence')::numeric>9223372036854775807 OR r->>'projectionSourceSha256' IS NULL OR r->>'projectionSourceSha256'!~'^[a-f0-9]{64}$' OR r->>'costSourceSha256' IS NULL OR r->>'costSourceSha256'!~'^[a-f0-9]{64}$' OR r->>'duplicateSourceSha256' IS NULL OR r->>'duplicateSourceSha256'!~'^[a-f0-9]{64}$' OR r->>'decision' IS NULL OR r->>'decision' NOT IN('distinct_costs','needs_review') OR jsonb_typeof(r->'recordedAt') IS DISTINCT FROM 'string' OR to_char((r->>'recordedAt')::timestamptz AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"') IS DISTINCT FROM r->>'recordedAt' OR jsonb_typeof(r->'evidence') IS DISTINCT FROM 'object' OR (r->'evidence')-ARRAY['reference','sha256']<>'{}'::jsonb OR NOT((r->'evidence')?&ARRAY['reference','sha256']) OR jsonb_typeof(r->'evidence'->'reference') IS DISTINCT FROM 'string' OR char_length(r->'evidence'->>'reference') NOT BETWEEN 1 AND 200 OR r->'evidence'->>'reference'<>btrim(r->'evidence'->>'reference') OR r->'evidence'->>'reference'~'[[:cntrl:]]' OR jsonb_typeof(r->'evidence'->'sha256') IS DISTINCT FROM 'string' OR r->'evidence'->>'sha256'!~'^[a-f0-9]{64}$' THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLOSE_DUPLICATE_HISTORY_REQUIRED';END IF;
  IF r->>'reviewSequence'='1' THEN IF r->'previousOperationId' IS DISTINCT FROM 'null'::jsonb THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLOSE_DUPLICATE_LINEAGE_REQUIRED';END IF;
  ELSE SELECT q.result INTO STRICT prior FROM crest_private.operations q WHERE q.business_id=business AND q.operation_id=(r->>'previousOperationId')::uuid AND q.command_type='finance.close_duplicate_review.save' AND q.state='committed';IF(prior->>'periodId',prior->>'groupId',(prior->>'reviewSequence')::numeric+1) IS DISTINCT FROM(r->>'periodId',r->>'groupId',(r->>'reviewSequence')::numeric) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLOSE_DUPLICATE_LINEAGE_REQUIRED';END IF;END IF;
  expected:=jsonb_build_object('schemaVersion',1,'profile','crest.period-close-cost-duplicate-review.v1','businessId',business,'operationId',operation,'recoveryEpoch',o.recovery_epoch,'periodId',p.id,'periodGeneration',r->>'periodGeneration','scope',jsonb_build_object('startsOn',p.starts_on,'throughOn',p.through_on,'timeZone',p.time_zone,'openingBoundary',p.opening_boundary),'groupId',(r->>'groupId')::uuid,'reviewSequence',r->>'reviewSequence','previousOperationId',r->'previousOperationId','projectionSourceSha256',r->>'projectionSourceSha256','costSourceSha256',r->>'costSourceSha256','duplicateSourceSha256',r->>'duplicateSourceSha256','decision',r->>'decision','group',candidate,'evidence',r->'evidence','reason',r->>'reason','auditEventId',(r->>'auditEventId')::uuid,'actorId',o.actor_id,'recordedAt',r->>'recordedAt','financialPostingAuthorized',false,'lockAuthorized',false);
  body:=jsonb_build_object('periodId',p.id,'periodGeneration',r->>'periodGeneration','groupId',(r->>'groupId')::uuid,'projectionSourceSha256',r->>'projectionSourceSha256','expectedPreviousOperationId',r->'previousOperationId','decision',r->>'decision','evidence',r->'evidence','reason',r->>'reason');
  IF o.payload_hash<>encode(sha256(convert_to(jsonb_build_array(o.command_type,1,business,o.actor_id,o.recovery_epoch,body)::text,'UTF8')),'hex') THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLOSE_DUPLICATE_HISTORY_REQUIRED';END IF;action_name:='review';
 ELSIF o.command_type='finance.close_duplicate_review.retire' THEN
  expected:=jsonb_build_object('schemaVersion',1,'profile','crest.period-close-cost-duplicate-review-retirement.v1','businessId',business,'operationId',operation,'originalEpoch',(r->>'originalEpoch')::uuid,'reviewEpoch',o.recovery_epoch,'periodId',(r->>'periodId')::uuid,'groupId',(r->>'groupId')::uuid,'reason',r->>'reason','auditEventId',(r->>'auditEventId')::uuid);
  IF o.payload_hash<>encode(sha256(convert_to(jsonb_build_array(o.command_type,1,business,o.actor_id,o.recovery_epoch,(r->>'originalEpoch')::uuid,operation,(r->>'periodId')::uuid,(r->>'groupId')::uuid,r->>'reason')::text,'UTF8')),'hex') THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLOSE_DUPLICATE_HISTORY_REQUIRED';END IF;action_name:='retire';
 ELSE RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLOSE_DUPLICATE_HISTORY_REQUIRED';END IF;
 IF r IS DISTINCT FROM expected OR EXISTS(SELECT FROM crest.atomic_finance_groups g WHERE g.business_id=business AND g.operation_id=operation) OR EXISTS(SELECT FROM crest.accounting_period_locks l WHERE l.business_id=business AND l.operation_id=operation) OR NOT EXISTS(SELECT FROM crest_private.audit_events a WHERE a.id=(r->>'auditEventId')::uuid AND a.business_id=business AND a.operation_id=operation AND a.entity_kind='period_close_duplicate_reviews' AND a.entity_id=operation AND a.entity_version=1 AND a.action=action_name AND a.reason=r->>'reason' AND a.actor_id=o.actor_id AND a.created_by=o.actor_id AND a.origin='manual' AND a.import_row_id IS NULL AND a.delta=jsonb_build_object('schemaVersion',1,'before',NULL,'after',r)) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLOSE_DUPLICATE_HISTORY_REQUIRED';END IF;RETURN r;
END $receipt$;
REVOKE ALL ON FUNCTION crest_private.close_duplicate_review_receipt(uuid,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.close_duplicate_review_receipt(uuid,uuid) TO crest_finance_account_owner;
CREATE FUNCTION crest_private.verify_close_duplicate_review() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $verify$
BEGIN PERFORM crest_private.close_duplicate_review_receipt(NEW.business_id,NEW.operation_id);RETURN NULL;END $verify$;
REVOKE ALL ON FUNCTION crest_private.verify_close_duplicate_review() FROM PUBLIC;GRANT EXECUTE ON FUNCTION crest_private.verify_close_duplicate_review() TO crest_schema_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
SET LOCAL ROLE crest_schema_owner;
CREATE CONSTRAINT TRIGGER close_duplicate_review_verified AFTER INSERT OR UPDATE ON crest_private.operations DEFERRABLE INITIALLY DEFERRED FOR EACH ROW WHEN(NEW.command_type IN('finance.close_duplicate_review.save','finance.close_duplicate_review.retire') AND NEW.state='committed') EXECUTE FUNCTION crest_private.verify_close_duplicate_review();
RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.lock_fictional_close_duplicate_review_save(credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,epoch uuid) RETURNS jsonb LANGUAGE sql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $fence$ SELECT crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true) $fence$;
REVOKE ALL ON FUNCTION crest_commands.lock_fictional_close_duplicate_review_save(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid) FROM PUBLIC;
CREATE FUNCTION crest_commands.lookup_fictional_close_duplicate_review(credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,original_epoch uuid,operation uuid,period uuid,candidate uuid) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $lookup$
DECLARE saved crest_private.operations;r jsonb;
BEGIN
 IF original_epoch IS NULL OR operation IS NULL OR period IS NULL OR candidate IS NULL THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CLOSE_DUPLICATE_INPUT_REQUIRED';END IF;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id',operation::text,true);
 SELECT * INTO saved FROM crest_private.operations o WHERE o.business_id=business AND o.operation_id=$10;
 IF NOT FOUND THEN RETURN jsonb_build_object('state',CASE WHEN EXISTS(SELECT FROM crest_private.business_recovery_authorities a WHERE a.business_id=business AND a.active_epoch=original_epoch) THEN 'absent' ELSE 'review_required' END);END IF;
 IF saved.command_type NOT IN('finance.close_duplicate_review.save','finance.close_duplicate_review.retire') OR saved.state<>'committed' OR(saved.result->>'periodId',saved.result->>'groupId') IS DISTINCT FROM(period::text,candidate::text) OR(saved.command_type='finance.close_duplicate_review.save' AND saved.recovery_epoch<>original_epoch) OR(saved.command_type='finance.close_duplicate_review.retire' AND saved.result->>'originalEpoch'<>original_epoch::text) THEN RETURN jsonb_build_object('state','review_required');END IF;
 r:=crest_private.close_duplicate_review_receipt(business,operation);PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);RETURN jsonb_build_object('state',CASE WHEN saved.command_type='finance.close_duplicate_review.retire' THEN 'retired' ELSE 'committed' END,'receipt',r);
END $lookup$;
REVOKE ALL ON FUNCTION crest_commands.lookup_fictional_close_duplicate_review(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid) FROM PUBLIC;
CREATE FUNCTION crest_commands.save_fictional_close_duplicate_review(credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,epoch uuid,operation uuid,body jsonb) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on SET datestyle='ISO, YMD' AS $save$
DECLARE projection jsonb;candidate jsonb;prior jsonb;receipt jsonb;digest text;saved crest_private.operations;claimed uuid;audit uuid:=gen_random_uuid();sequence bigint;p crest.accounting_periods;
BEGIN
 IF operation IS NULL OR jsonb_typeof(body) IS DISTINCT FROM 'object' OR octet_length(body::text)>16384 OR NOT body?&ARRAY['periodId','periodGeneration','groupId','projectionSourceSha256','expectedPreviousOperationId','decision','evidence','reason'] OR body-ARRAY['periodId','periodGeneration','groupId','projectionSourceSha256','expectedPreviousOperationId','decision','evidence','reason']<>'{}'::jsonb OR body->>'periodId' IS NULL OR body->>'groupId' IS NULL OR body->>'decision' IS NULL OR body->>'decision' NOT IN('distinct_costs','needs_review') OR jsonb_typeof(body->'periodGeneration') IS DISTINCT FROM 'string' OR body->>'periodGeneration'!~'^(0|[1-9][0-9]{0,18})$' OR(body->>'periodGeneration')::numeric>9223372036854775806 OR(body->>'periodGeneration')::numeric%2<>0 OR jsonb_typeof(body->'projectionSourceSha256') IS DISTINCT FROM 'string' OR body->>'projectionSourceSha256'!~'^[a-f0-9]{64}$' OR jsonb_typeof(body->'reason') IS DISTINCT FROM 'string' OR char_length(body->>'reason') NOT BETWEEN 1 AND 1000 OR body->>'reason'<>btrim(body->>'reason') OR body->>'reason'~'[[:cntrl:]]' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CLOSE_DUPLICATE_INPUT_REQUIRED';END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id',operation::text,true);
 IF NOT EXISTS(SELECT FROM crest.memberships m WHERE(m.business_id,m.actor_id,m.role,m.active)=(business,actor,'owner',true)) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='CLOSE_DUPLICATE_OWNER_REQUIRED';END IF;
 PERFORM id FROM crest_private.finance_controls WHERE business_id=business FOR UPDATE;IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='FINANCE_ACCOUNT_SETUP_REQUIRED';END IF;
 digest:=encode(sha256(convert_to(jsonb_build_array('finance.close_duplicate_review.save',1,business,actor,epoch,body)::text,'UTF8')),'hex');SELECT * INTO saved FROM crest_private.operations o WHERE o.business_id=business AND o.operation_id=$10;
 IF FOUND THEN IF(saved.command_type,saved.state,saved.actor_id,saved.recovery_epoch,saved.payload_hash) IS DISTINCT FROM('finance.close_duplicate_review.save'::text,'committed'::text,actor,epoch,digest) THEN RETURN jsonb_build_object('state','conflict','reason','operation');END IF;RETURN jsonb_build_object('state','committed','receipt',crest_private.close_duplicate_review_receipt(business,operation));END IF;
 projection:=crest_commands.read_fictional_period_close_cost_duplicate_groups($1,$2,$3,$4,$5,$6,$7,$8,(body->>'periodId')::uuid,(body->>'periodGeneration')::bigint);
 IF projection->>'sourceSha256'<>body->>'projectionSourceSha256' THEN RETURN jsonb_build_object('state','conflict','reason','source');END IF;
 SELECT value INTO candidate FROM jsonb_array_elements(projection->'groups') WHERE value->>'id'=body->>'groupId';IF candidate IS NULL THEN RETURN jsonb_build_object('state','conflict','reason','source');END IF;
 SELECT * INTO STRICT p FROM crest.accounting_periods WHERE business_id=business AND id=(body->>'periodId')::uuid;
 SELECT o.result INTO prior FROM crest_private.operations o WHERE o.business_id=business AND o.command_type='finance.close_duplicate_review.save' AND o.state='committed' AND(o.result->>'periodId',o.result->>'groupId')=(body->>'periodId',body->>'groupId') ORDER BY(o.result->>'reviewSequence')::bigint DESC LIMIT 1;
 IF prior->>'operationId' IS DISTINCT FROM body->>'expectedPreviousOperationId' THEN RETURN jsonb_build_object('state','conflict','reason','revision');END IF;
 IF(prior->>'reviewSequence')::numeric>=9223372036854775807 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='CLOSE_DUPLICATE_CAPACITY_REQUIRED';END IF;sequence:=coalesce((prior->>'reviewSequence')::bigint,0)+1;
 INSERT INTO crest_private.operations(business_id,operation_id,actor_id,command_type,schema_version,recovery_epoch,payload_hash,created_by,origin) VALUES(business,operation,actor,'finance.close_duplicate_review.save',1,epoch,digest,actor,'manual') ON CONFLICT(business_id,operation_id) DO NOTHING RETURNING id INTO claimed;IF claimed IS NULL THEN RETURN jsonb_build_object('state','conflict','reason','operation');END IF;
 receipt:=jsonb_build_object('schemaVersion',1,'profile','crest.period-close-cost-duplicate-review.v1','businessId',business,'operationId',operation,'recoveryEpoch',epoch,'periodId',p.id,'periodGeneration',body->>'periodGeneration','scope',jsonb_build_object('startsOn',p.starts_on,'throughOn',p.through_on,'timeZone',p.time_zone,'openingBoundary',p.opening_boundary),'groupId',body->>'groupId','reviewSequence',sequence::text,'previousOperationId',body->'expectedPreviousOperationId','projectionSourceSha256',projection->>'sourceSha256','costSourceSha256',projection->>'costSourceSha256','duplicateSourceSha256',projection->>'duplicateSourceSha256','decision',body->>'decision','group',candidate,'evidence',body->'evidence','reason',body->>'reason','auditEventId',audit,'actorId',actor,'recordedAt',to_char(clock_timestamp() AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),'financialPostingAuthorized',false,'lockAuthorized',false);IF octet_length(receipt::text)>65536 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='CLOSE_DUPLICATE_CAPACITY_REQUIRED';END IF;
 INSERT INTO crest_private.audit_events(id,business_id,operation_id,actor_id,created_by,entity_kind,entity_id,entity_version,action,reason,delta,origin) VALUES(audit,business,operation,actor,actor,'period_close_duplicate_reviews',operation,1,'review',body->>'reason',jsonb_build_object('schemaVersion',1,'before',NULL,'after',receipt),'manual');UPDATE crest_private.operations o SET state='committed',result_schema_version=1,result=receipt WHERE o.business_id=business AND o.operation_id=$10;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);RETURN jsonb_build_object('state','committed','receipt',receipt);
END $save$;
REVOKE ALL ON FUNCTION crest_commands.save_fictional_close_duplicate_review(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,jsonb) FROM PUBLIC;
CREATE FUNCTION crest_commands.retire_fictional_close_duplicate_review(credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,review_epoch uuid,original_epoch uuid,operation uuid,period uuid,candidate uuid,reason text) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $retire$
DECLARE original jsonb;receipt jsonb;claimed uuid;audit uuid:=gen_random_uuid();digest text;
BEGIN
 IF reason IS NULL OR char_length(reason) NOT BETWEEN 1 AND 1000 OR reason<>btrim(reason) OR reason~'[[:cntrl:]]' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CLOSE_DUPLICATE_INPUT_REQUIRED';END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id',operation::text,true);
 IF NOT EXISTS(SELECT FROM crest.memberships m WHERE(m.business_id,m.actor_id,m.role,m.active)=(business,actor,'owner',true)) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='CLOSE_DUPLICATE_OWNER_REQUIRED';END IF;
 PERFORM id FROM crest_private.finance_controls WHERE business_id=business FOR UPDATE;IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='FINANCE_ACCOUNT_SETUP_REQUIRED';END IF;
 original:=crest_commands.lookup_fictional_close_duplicate_review($1,$2,$3,$4,$5,$6,$7,$8,$10,$11,$12,$13);IF original->>'state' IN('committed','retired') THEN RETURN original;END IF;
 IF EXISTS(SELECT FROM crest_private.operations o WHERE o.business_id=business AND o.operation_id=$11) THEN RETURN jsonb_build_object('state','review_required');END IF;
 receipt:=jsonb_build_object('schemaVersion',1,'profile','crest.period-close-cost-duplicate-review-retirement.v1','businessId',business,'operationId',operation,'originalEpoch',original_epoch,'reviewEpoch',review_epoch,'periodId',period,'groupId',candidate,'reason',reason,'auditEventId',audit);digest:=encode(sha256(convert_to(jsonb_build_array('finance.close_duplicate_review.retire',1,business,actor,review_epoch,original_epoch,operation,period,candidate,reason)::text,'UTF8')),'hex');
 INSERT INTO crest_private.operations(business_id,operation_id,actor_id,command_type,schema_version,recovery_epoch,payload_hash,created_by,origin) VALUES(business,operation,actor,'finance.close_duplicate_review.retire',1,review_epoch,digest,actor,'manual') ON CONFLICT(business_id,operation_id) DO NOTHING RETURNING id INTO claimed;IF claimed IS NULL THEN RETURN crest_commands.lookup_fictional_close_duplicate_review($1,$2,$3,$4,$5,$6,$7,$8,$10,$11,$12,$13);END IF;
 INSERT INTO crest_private.audit_events(id,business_id,operation_id,actor_id,created_by,entity_kind,entity_id,entity_version,action,reason,delta,origin) VALUES(audit,business,operation,actor,actor,'period_close_duplicate_reviews',operation,1,'retire',reason,jsonb_build_object('schemaVersion',1,'before',NULL,'after',receipt),'manual');UPDATE crest_private.operations o SET state='committed',result_schema_version=1,result=receipt WHERE o.business_id=business AND o.operation_id=$11;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);RETURN jsonb_build_object('state','retired','receipt',receipt);
END $retire$;
REVOKE ALL ON FUNCTION crest_commands.retire_fictional_close_duplicate_review(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,uuid,text) FROM PUBLIC;
CREATE FUNCTION crest_commands.read_fictional_close_duplicate_reviews(credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,period uuid,generation bigint) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $register$
DECLARE projection jsonb;candidate jsonb;latest jsonb;result_rows jsonb:='[]';current_source boolean;body jsonb;
BEGIN
 projection:=crest_commands.read_fictional_period_close_cost_duplicate_groups($1,$2,$3,$4,$5,$6,$7,$8,$9,$10);
 FOR candidate IN SELECT value FROM jsonb_array_elements(projection->'groups') LOOP
  latest:=NULL;SELECT crest_private.close_duplicate_review_receipt(business,o.operation_id) INTO latest FROM crest_private.operations o WHERE o.business_id=business AND o.command_type='finance.close_duplicate_review.save' AND o.state='committed' AND(o.result->>'periodId',o.result->>'groupId')=(period::text,candidate->>'id') ORDER BY(o.result->>'reviewSequence')::bigint DESC LIMIT 1;
  current_source:=coalesce(latest->>'periodGeneration'=generation::text AND latest->>'projectionSourceSha256'=projection->>'sourceSha256' AND latest->'group'=candidate,false);
  result_rows:=result_rows||jsonb_build_array(jsonb_build_object('groupId',candidate->>'id','reviewOperationId',latest->>'operationId','reviewSequence',coalesce(latest->>'reviewSequence','0'),'decision',latest->>'decision','reviewGeneration',latest->>'periodGeneration','reviewProjectionSourceSha256',latest->>'projectionSourceSha256','sourceCurrent',current_source,'distinctApproved',coalesce(current_source AND latest->>'decision'='distinct_costs',false)));
 END LOOP;
 body:=jsonb_build_object('profile','crest.period-close-cost-duplicate-reviews.v1','businessId',business,'periodId',period,'periodGeneration',generation::text,'projectionSourceSha256',projection->>'sourceSha256','costSourceSha256',projection->>'costSourceSha256','duplicateSourceSha256',projection->>'duplicateSourceSha256','rows',result_rows,'allCandidatesReviewed',NOT EXISTS(SELECT FROM jsonb_array_elements(result_rows)x WHERE x->>'distinctApproved'<>'true'),'completeDuplicateInventory',false,'completeExceptionInventory',false,'lockAuthorized',false);
 IF octet_length(body::text)>1048000 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='CLOSE_DUPLICATE_CAPACITY_REQUIRED';END IF;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);RETURN body||jsonb_build_object('sourceSha256',encode(sha256(convert_to(body::text,'UTF8')),'hex'));
END $register$;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_close_duplicate_reviews(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;

-- Next exact component: supplier_draft_cancellation167
-- Held167: explicit retained accidental-duplicate disposition, never a payable reversal.
RESET ROLE;
DO $base$ BEGIN
 IF (SELECT count(*) FROM supabase_migrations.schema_migrations)<>166 OR to_regprocedure('crest_private.close_cost_original_item(uuid,text,uuid,bigint)') IS NULL THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='SUPPLIER_CANCEL_BASE_REQUIRED';END IF;
END $base$;
SET LOCAL ROLE crest_schema_owner;
CREATE POLICY supplier_cancel_operation_read ON crest_private.operations FOR SELECT TO crest_finance_account_owner USING(command_type IN('finance.supplier_draft.cancel','finance.supplier_draft.cancel_retire') AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid);
CREATE POLICY supplier_cancel_operation_claim ON crest_private.operations FOR INSERT TO crest_finance_account_owner WITH CHECK(command_type IN('finance.supplier_draft.cancel','finance.supplier_draft.cancel_retire') AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND created_by=actor_id AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND schema_version=1 AND state='pending' AND origin='manual' AND import_row_id IS NULL);
CREATE POLICY supplier_cancel_operation_finish ON crest_private.operations FOR UPDATE TO crest_finance_account_owner USING(command_type IN('finance.supplier_draft.cancel','finance.supplier_draft.cancel_retire') AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND state='pending') WITH CHECK(command_type IN('finance.supplier_draft.cancel','finance.supplier_draft.cancel_retire') AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND state='committed' AND result_schema_version=1);
CREATE POLICY supplier_cancel_operation_integrity ON crest_private.operations FOR SELECT TO crest_finance_integrity_owner USING(command_type IN('finance.supplier_draft.cancel','finance.supplier_draft.cancel_retire'));
CREATE POLICY supplier_cancel_audit_integrity ON crest_private.audit_events FOR SELECT TO crest_finance_integrity_owner USING(entity_kind='supplier_draft_cancellations');
CREATE POLICY supplier_cancel_audit_append ON crest_private.audit_events FOR INSERT TO crest_finance_account_owner WITH CHECK(entity_kind='supplier_draft_cancellations' AND entity_id=operation_id AND entity_version=1 AND action IN('review','retire') AND origin='manual' AND import_row_id IS NULL AND reason IS NOT NULL AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND created_by=actor_id AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
CREATE UNIQUE INDEX supplier_draft_one_cancellation ON crest_private.operations(business_id,(result->>'billId')) WHERE command_type='finance.supplier_draft.cancel' AND state='committed';
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.supplier_draft_cancellation_receipt(business uuid,operation uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on SET datestyle='ISO, YMD' AS $receipt$
DECLARE o record;r jsonb;original jsonb;retained jsonb;expected jsonb;body jsonb;digest text;action_name text;
BEGIN
 SELECT q.command_type,q.state,q.schema_version,q.result_schema_version,q.result,q.actor_id,q.created_by,q.origin,q.import_row_id,q.payload_hash,q.recovery_epoch INTO STRICT o FROM crest_private.operations q WHERE q.business_id=business AND q.operation_id=operation;r:=o.result;
 IF(o.state,o.schema_version,o.result_schema_version,o.created_by,o.origin) IS DISTINCT FROM('committed'::text,1,1,o.actor_id,'manual'::text) OR o.import_row_id IS NOT NULL OR jsonb_typeof(r) IS DISTINCT FROM 'object' OR jsonb_typeof(r->'billId') IS DISTINCT FROM 'string' OR jsonb_typeof(r->'revision') IS DISTINCT FROM 'string' OR r->>'revision'!~'^[1-9][0-9]{0,18}$' OR(r->>'revision')::numeric>9223372036854775807 OR r->>'auditEventId' IS NULL OR jsonb_typeof(r->'reason') IS DISTINCT FROM 'string' OR char_length(r->>'reason') NOT BETWEEN 1 AND 1000 OR r->>'reason'<>btrim(r->>'reason') OR r->>'reason'~'[[:cntrl:]]' THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='SUPPLIER_CANCEL_HISTORY_REQUIRED';END IF;
 IF o.command_type='finance.supplier_draft.cancel' THEN
  IF jsonb_typeof(r->'retainedBillId') IS DISTINCT FROM 'string' OR r->>'retainedBillId'=r->>'billId' OR jsonb_typeof(r->'retainedRevision') IS DISTINCT FROM 'string' OR r->>'retainedRevision'!~'^[1-9][0-9]{0,18}$' OR(r->>'retainedRevision')::numeric>9223372036854775807 OR jsonb_typeof(r->'recordedAt') IS DISTINCT FROM 'string' OR to_char((r->>'recordedAt')::timestamptz AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"') IS DISTINCT FROM r->>'recordedAt' OR jsonb_typeof(r->'evidence') IS DISTINCT FROM 'object' OR (r->'evidence')-ARRAY['reference','sha256']<>'{}'::jsonb OR NOT((r->'evidence')?&ARRAY['reference','sha256']) OR jsonb_typeof(r->'evidence'->'reference') IS DISTINCT FROM 'string' OR char_length(r->'evidence'->>'reference') NOT BETWEEN 1 AND 200 OR r->'evidence'->>'reference'<>btrim(r->'evidence'->>'reference') OR r->'evidence'->>'reference'~'[[:cntrl:]]' OR jsonb_typeof(r->'evidence'->'sha256') IS DISTINCT FROM 'string' OR r->'evidence'->>'sha256'!~'^[a-f0-9]{64}$' THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='SUPPLIER_CANCEL_HISTORY_REQUIRED';END IF;
  original:=crest_private.close_cost_original_item(business,'supplier_bill_draft',(r->>'billId')::uuid,(r->>'revision')::bigint);retained:=crest_private.close_cost_original_item(business,'supplier_bill_draft',(r->>'retainedBillId')::uuid,(r->>'retainedRevision')::bigint);
  IF original IS NULL OR retained IS NULL OR EXISTS(SELECT FROM crest.supplier_payables p WHERE p.business_id=business AND p.bill_id=(r->>'billId')::uuid) OR EXISTS(SELECT FROM crest.supplier_bill_draft_revisions d WHERE d.business_id=business AND d.bill_id=(r->>'billId')::uuid AND d.revision>(r->>'revision')::bigint) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='SUPPLIER_CANCEL_SOURCE_REQUIRED';END IF;
  expected:=jsonb_build_object('schemaVersion',1,'profile','crest.supplier-bill-duplicate-cancellation.v1','businessId',business,'operationId',operation,'recoveryEpoch',o.recovery_epoch,'billId',(r->>'billId')::uuid,'revision',r->>'revision','retainedBillId',(r->>'retainedBillId')::uuid,'retainedRevision',r->>'retainedRevision','draft',original,'retainedDraft',retained,'evidence',r->'evidence','reason',r->>'reason','actorId',o.actor_id,'recordedAt',r->>'recordedAt','auditEventId',(r->>'auditEventId')::uuid,'financialPostingAuthorized',false);
  body:=jsonb_build_object('billId',(r->>'billId')::uuid,'revision',r->>'revision','retainedBillId',(r->>'retainedBillId')::uuid,'retainedRevision',r->>'retainedRevision','evidence',r->'evidence','reason',r->>'reason');digest:=encode(sha256(convert_to(jsonb_build_array(o.command_type,1,business,o.actor_id,o.recovery_epoch,body)::text,'UTF8')),'hex');action_name:='review';
 ELSIF o.command_type='finance.supplier_draft.cancel_retire' THEN
  IF jsonb_typeof(r->'originalEpoch') IS DISTINCT FROM 'string' THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='SUPPLIER_CANCEL_HISTORY_REQUIRED';END IF;
  expected:=jsonb_build_object('schemaVersion',1,'profile','crest.supplier-bill-cancellation-retirement.v1','businessId',business,'operationId',operation,'originalEpoch',(r->>'originalEpoch')::uuid,'reviewEpoch',o.recovery_epoch,'billId',(r->>'billId')::uuid,'revision',r->>'revision','reason',r->>'reason','auditEventId',(r->>'auditEventId')::uuid);digest:=encode(sha256(convert_to(jsonb_build_array(o.command_type,1,business,o.actor_id,o.recovery_epoch,(r->>'originalEpoch')::uuid,operation,(r->>'billId')::uuid,r->>'revision',r->>'reason')::text,'UTF8')),'hex');action_name:='retire';
 ELSE RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='SUPPLIER_CANCEL_HISTORY_REQUIRED';END IF;
 IF octet_length(r::text)>65536 OR r IS DISTINCT FROM expected OR o.payload_hash IS DISTINCT FROM digest OR EXISTS(SELECT FROM crest.atomic_finance_groups g WHERE g.business_id=business AND g.operation_id=operation) OR NOT EXISTS(SELECT FROM crest_private.audit_events a WHERE a.id=(r->>'auditEventId')::uuid AND a.business_id=business AND a.operation_id=operation AND a.entity_kind='supplier_draft_cancellations' AND a.entity_id=operation AND a.entity_version=1 AND a.action=action_name AND a.reason=r->>'reason' AND a.actor_id=o.actor_id AND a.created_by=o.actor_id AND a.origin='manual' AND a.import_row_id IS NULL AND a.delta=jsonb_build_object('schemaVersion',1,'before',NULL,'after',r)) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='SUPPLIER_CANCEL_HISTORY_REQUIRED';END IF;RETURN r;
END $receipt$;
REVOKE ALL ON FUNCTION crest_private.supplier_draft_cancellation_receipt(uuid,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.supplier_draft_cancellation_receipt(uuid,uuid),crest_private.close_cost_original_item(uuid,text,uuid,bigint) TO crest_finance_account_owner;
CREATE FUNCTION crest_private.verify_supplier_draft_cancellation() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $verify$
BEGIN PERFORM crest_private.supplier_draft_cancellation_receipt(NEW.business_id,NEW.operation_id);RETURN NULL;END $verify$;
REVOKE ALL ON FUNCTION crest_private.verify_supplier_draft_cancellation() FROM PUBLIC;GRANT EXECUTE ON FUNCTION crest_private.verify_supplier_draft_cancellation() TO crest_schema_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
SET LOCAL ROLE crest_schema_owner;
CREATE CONSTRAINT TRIGGER supplier_draft_cancellation_verified AFTER INSERT OR UPDATE ON crest_private.operations DEFERRABLE INITIALLY DEFERRED FOR EACH ROW WHEN(NEW.command_type IN('finance.supplier_draft.cancel','finance.supplier_draft.cancel_retire') AND NEW.state='committed') EXECUTE FUNCTION crest_private.verify_supplier_draft_cancellation();
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_private.refuse_cancelled_supplier_bill() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $guard$
BEGIN
 PERFORM set_config('crest.business_id',NEW.business_id::text,true);PERFORM id FROM crest_private.finance_controls WHERE business_id=NEW.business_id FOR UPDATE;
 IF EXISTS(SELECT FROM crest_private.operations o WHERE o.business_id=NEW.business_id AND o.command_type='finance.supplier_draft.cancel' AND o.state='committed' AND o.result->>'billId'=NEW.bill_id::text) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='SUPPLIER_BILL_DRAFT_CANCELLED';END IF;RETURN NEW;
END $guard$;
REVOKE ALL ON FUNCTION crest_private.refuse_cancelled_supplier_bill() FROM PUBLIC;GRANT EXECUTE ON FUNCTION crest_private.refuse_cancelled_supplier_bill() TO crest_schema_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_account_owner;
SET LOCAL ROLE crest_schema_owner;
CREATE TRIGGER supplier_cancelled_draft_refused BEFORE INSERT ON crest.supplier_bill_draft_revisions FOR EACH ROW EXECUTE FUNCTION crest_private.refuse_cancelled_supplier_bill();
CREATE TRIGGER supplier_cancelled_payable_refused BEFORE INSERT ON crest.supplier_payables FOR EACH ROW EXECUTE FUNCTION crest_private.refuse_cancelled_supplier_bill();
RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.lock_fictional_supplier_draft_cancellation(credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,epoch uuid) RETURNS jsonb LANGUAGE sql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $fence$ SELECT crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true) $fence$;
REVOKE ALL ON FUNCTION crest_commands.lock_fictional_supplier_draft_cancellation(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid) FROM PUBLIC;
CREATE FUNCTION crest_commands.lookup_fictional_supplier_draft_cancellation(credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,original_epoch uuid,operation uuid,bill uuid,revision bigint) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $lookup$
DECLARE saved crest_private.operations;r jsonb;
BEGIN
 IF original_epoch IS NULL OR operation IS NULL OR bill IS NULL OR revision IS NULL OR revision<1 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='SUPPLIER_CANCEL_INPUT_REQUIRED';END IF;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id',operation::text,true);
 SELECT * INTO saved FROM crest_private.operations o WHERE o.business_id=business AND o.operation_id=$10;
 IF NOT FOUND THEN RETURN jsonb_build_object('state',CASE WHEN EXISTS(SELECT FROM crest_private.business_recovery_authorities a WHERE a.business_id=business AND a.active_epoch=original_epoch) THEN 'absent' ELSE 'review_required' END);END IF;
 IF saved.command_type NOT IN('finance.supplier_draft.cancel','finance.supplier_draft.cancel_retire') OR saved.state<>'committed' OR(saved.result->>'billId',saved.result->>'revision') IS DISTINCT FROM(bill::text,revision::text) OR(saved.command_type='finance.supplier_draft.cancel' AND saved.recovery_epoch<>original_epoch) OR(saved.command_type='finance.supplier_draft.cancel_retire' AND saved.result->>'originalEpoch'<>original_epoch::text) THEN RETURN jsonb_build_object('state','review_required');END IF;
 r:=crest_private.supplier_draft_cancellation_receipt(business,operation);PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);RETURN jsonb_build_object('state',CASE WHEN saved.command_type='finance.supplier_draft.cancel' THEN 'committed' ELSE 'retired' END,'receipt',r);
END $lookup$;
REVOKE ALL ON FUNCTION crest_commands.lookup_fictional_supplier_draft_cancellation(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,bigint) FROM PUBLIC;
CREATE FUNCTION crest_commands.cancel_fictional_supplier_bill_draft(credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,epoch uuid,operation uuid,body jsonb) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on SET datestyle='ISO, YMD' AS $cancel$
DECLARE target crest.supplier_bill_draft_revisions;retained crest.supplier_bill_draft_revisions;saved crest_private.operations;digest text;receipt jsonb;claimed uuid;audit uuid:=gen_random_uuid();
BEGIN
 IF operation IS NULL OR jsonb_typeof(body) IS DISTINCT FROM 'object' OR octet_length(body::text)>8192 OR NOT body?&ARRAY['billId','revision','retainedBillId','retainedRevision','evidence','reason'] OR body-ARRAY['billId','revision','retainedBillId','retainedRevision','evidence','reason']<>'{}'::jsonb OR jsonb_typeof(body->'billId') IS DISTINCT FROM 'string' OR jsonb_typeof(body->'retainedBillId') IS DISTINCT FROM 'string' OR body->>'billId'=body->>'retainedBillId' OR jsonb_typeof(body->'revision') IS DISTINCT FROM 'string' OR body->>'revision'!~'^[1-9][0-9]{0,18}$' OR(body->>'revision')::numeric>9223372036854775807 OR jsonb_typeof(body->'retainedRevision') IS DISTINCT FROM 'string' OR body->>'retainedRevision'!~'^[1-9][0-9]{0,18}$' OR(body->>'retainedRevision')::numeric>9223372036854775807 OR jsonb_typeof(body->'reason') IS DISTINCT FROM 'string' OR char_length(body->>'reason') NOT BETWEEN 1 AND 1000 OR body->>'reason'<>btrim(body->>'reason') OR body->>'reason'~'[[:cntrl:]]' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='SUPPLIER_CANCEL_INPUT_REQUIRED';END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id',operation::text,true);
 IF NOT EXISTS(SELECT FROM crest.memberships m WHERE(m.business_id,m.actor_id,m.role,m.active)=(business,actor,'owner',true)) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='SUPPLIER_CANCEL_OWNER_REQUIRED';END IF;
 PERFORM id FROM crest_private.finance_controls WHERE business_id=business FOR UPDATE;IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='FINANCE_ACCOUNT_SETUP_REQUIRED';END IF;
 digest:=encode(sha256(convert_to(jsonb_build_array('finance.supplier_draft.cancel',1,business,actor,epoch,body)::text,'UTF8')),'hex');SELECT * INTO saved FROM crest_private.operations o WHERE o.business_id=business AND o.operation_id=$10;
 IF FOUND THEN IF(saved.command_type,saved.state,saved.actor_id,saved.recovery_epoch,saved.payload_hash) IS DISTINCT FROM('finance.supplier_draft.cancel'::text,'committed'::text,actor,epoch,digest) THEN RETURN jsonb_build_object('state','conflict','reason','operation');END IF;RETURN jsonb_build_object('state','committed','receipt',crest_private.supplier_draft_cancellation_receipt(business,operation));END IF;
 SELECT * INTO target FROM crest.supplier_bill_draft_revisions d WHERE d.business_id=business AND d.bill_id=(body->>'billId')::uuid ORDER BY d.revision DESC LIMIT 1;
 SELECT * INTO retained FROM crest.supplier_bill_draft_revisions d WHERE d.business_id=business AND d.bill_id=(body->>'retainedBillId')::uuid ORDER BY d.revision DESC LIMIT 1;
 IF target.revision IS DISTINCT FROM(body->>'revision')::bigint OR retained.revision IS DISTINCT FROM(body->>'retainedRevision')::bigint THEN RETURN jsonb_build_object('state','conflict','reason','revision');END IF;
 IF EXISTS(SELECT FROM crest.supplier_payables p WHERE p.business_id=business AND p.bill_id=target.bill_id) THEN RETURN jsonb_build_object('state','conflict','reason','posted');END IF;
 IF EXISTS(SELECT FROM crest_private.operations o WHERE o.business_id=business AND o.command_type='finance.supplier_draft.cancel' AND o.state='committed' AND o.result->>'billId' IN(target.bill_id::text,retained.bill_id::text)) THEN RETURN jsonb_build_object('state','conflict','reason','cancelled');END IF;
 IF EXISTS(SELECT FROM crest.supplier_bill_draft_revisions d JOIN crest.accounting_periods p ON p.business_id=d.business_id AND(d.payload->>'incurredOn')::date BETWEEN p.starts_on AND p.through_on JOIN LATERAL(SELECT l.state FROM crest.accounting_period_locks l WHERE l.business_id=p.business_id AND l.period_id=p.id ORDER BY l.generation DESC LIMIT 1)latest ON true WHERE d.business_id=business AND d.bill_id=target.bill_id AND latest.state='locked') THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='ACCOUNTING_PERIOD_LOCKED';END IF;
 INSERT INTO crest_private.operations(business_id,operation_id,actor_id,command_type,schema_version,recovery_epoch,payload_hash,created_by,origin) VALUES(business,operation,actor,'finance.supplier_draft.cancel',1,epoch,digest,actor,'manual') ON CONFLICT(business_id,operation_id) DO NOTHING RETURNING id INTO claimed;IF claimed IS NULL THEN RETURN jsonb_build_object('state','conflict','reason','operation');END IF;
 receipt:=jsonb_build_object('schemaVersion',1,'profile','crest.supplier-bill-duplicate-cancellation.v1','businessId',business,'operationId',operation,'recoveryEpoch',epoch,'billId',target.bill_id,'revision',target.revision::text,'retainedBillId',retained.bill_id,'retainedRevision',retained.revision::text,'draft',crest_private.close_cost_original_item(business,'supplier_bill_draft',target.bill_id,target.revision),'retainedDraft',crest_private.close_cost_original_item(business,'supplier_bill_draft',retained.bill_id,retained.revision),'evidence',body->'evidence','reason',body->>'reason','actorId',actor,'recordedAt',to_char(clock_timestamp() AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),'auditEventId',audit,'financialPostingAuthorized',false);
 INSERT INTO crest_private.audit_events(id,business_id,operation_id,actor_id,created_by,entity_kind,entity_id,entity_version,action,reason,delta,origin) VALUES(audit,business,operation,actor,actor,'supplier_draft_cancellations',operation,1,'review',body->>'reason',jsonb_build_object('schemaVersion',1,'before',NULL,'after',receipt),'manual');UPDATE crest_private.operations o SET state='committed',result_schema_version=1,result=receipt WHERE o.business_id=business AND o.operation_id=$10;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);RETURN jsonb_build_object('state','committed','receipt',receipt);
END $cancel$;
REVOKE ALL ON FUNCTION crest_commands.cancel_fictional_supplier_bill_draft(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,jsonb) FROM PUBLIC;
CREATE FUNCTION crest_commands.retire_fictional_supplier_draft_cancellation(credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,review_epoch uuid,original_epoch uuid,operation uuid,bill uuid,revision bigint,reason text) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $retire$
DECLARE original jsonb;receipt jsonb;claimed uuid;audit uuid:=gen_random_uuid();digest text;
BEGIN
 IF reason IS NULL OR char_length(reason) NOT BETWEEN 1 AND 1000 OR reason<>btrim(reason) OR reason~'[[:cntrl:]]' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='SUPPLIER_CANCEL_INPUT_REQUIRED';END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id',operation::text,true);
 IF NOT EXISTS(SELECT FROM crest.memberships m WHERE(m.business_id,m.actor_id,m.role,m.active)=(business,actor,'owner',true)) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='SUPPLIER_CANCEL_OWNER_REQUIRED';END IF;
 PERFORM id FROM crest_private.finance_controls WHERE business_id=business FOR UPDATE;IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='FINANCE_ACCOUNT_SETUP_REQUIRED';END IF;
 original:=crest_commands.lookup_fictional_supplier_draft_cancellation($1,$2,$3,$4,$5,$6,$7,$8,$10,$11,$12,$13);IF original->>'state' IN('committed','retired') THEN RETURN original;END IF;
 IF EXISTS(SELECT FROM crest_private.operations o WHERE o.business_id=business AND o.operation_id=$11) THEN RETURN jsonb_build_object('state','review_required');END IF;
 receipt:=jsonb_build_object('schemaVersion',1,'profile','crest.supplier-bill-cancellation-retirement.v1','businessId',business,'operationId',operation,'originalEpoch',original_epoch,'reviewEpoch',review_epoch,'billId',bill,'revision',revision::text,'reason',reason,'auditEventId',audit);digest:=encode(sha256(convert_to(jsonb_build_array('finance.supplier_draft.cancel_retire',1,business,actor,review_epoch,original_epoch,operation,bill,revision::text,reason)::text,'UTF8')),'hex');
 INSERT INTO crest_private.operations(business_id,operation_id,actor_id,command_type,schema_version,recovery_epoch,payload_hash,created_by,origin) VALUES(business,operation,actor,'finance.supplier_draft.cancel_retire',1,review_epoch,digest,actor,'manual') ON CONFLICT(business_id,operation_id) DO NOTHING RETURNING id INTO claimed;IF claimed IS NULL THEN RETURN crest_commands.lookup_fictional_supplier_draft_cancellation($1,$2,$3,$4,$5,$6,$7,$8,$10,$11,$12,$13);END IF;
 INSERT INTO crest_private.audit_events(id,business_id,operation_id,actor_id,created_by,entity_kind,entity_id,entity_version,action,reason,delta,origin) VALUES(audit,business,operation,actor,actor,'supplier_draft_cancellations',operation,1,'retire',reason,jsonb_build_object('schemaVersion',1,'before',NULL,'after',receipt),'manual');UPDATE crest_private.operations o SET state='committed',result_schema_version=1,result=receipt WHERE o.business_id=business AND o.operation_id=$11;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);RETURN jsonb_build_object('state','retired','receipt',receipt);
END $retire$;
REVOKE ALL ON FUNCTION crest_commands.retire_fictional_supplier_draft_cancellation(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,bigint,text) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;

-- Next exact component: supplier_original_source_fence167
-- Held167: supplier originals use the finance fence before the bill advisory lock.
RESET ROLE;
DO $base$ BEGIN
 IF (SELECT count(*) FROM supabase_migrations.schema_migrations)<>166 OR NOT EXISTS(SELECT FROM supabase_migrations.schema_migrations WHERE version='20270526185000' AND name='owner_custody_interval_history') OR to_regprocedure('crest_private.supplier_draft_cancellation_receipt(uuid,uuid)') IS NULL THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='SUPPLIER_ORIGINAL_FENCE_BASE_REQUIRED';END IF;
END $base$;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_private.lock_supplier_original_source(business uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $lock$
BEGIN
 IF business IS NULL OR business::text IS DISTINCT FROM current_setting('crest.business_id',true) OR nullif(current_setting('crest.actor_id',true),'') IS NULL THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='SUPPLIER_ORIGINAL_FENCE_SCOPE_REQUIRED';END IF;
 -- No close/cancellation exists before finance setup; preserve that preparation path.
 PERFORM id FROM crest_private.finance_controls WHERE business_id=business FOR UPDATE;
END $lock$;
REVOKE ALL ON FUNCTION crest_private.lock_supplier_original_source(uuid) FROM PUBLIC;
CREATE FUNCTION crest_private.require_supplier_original_source_writable(business uuid,bill uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $writable$
BEGIN
 IF bill IS NULL THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='SUPPLIER_ORIGINAL_INPUT_REQUIRED';END IF;
 PERFORM crest_private.lock_supplier_original_source(business);
 IF EXISTS(SELECT FROM crest_private.operations o WHERE o.business_id=business AND o.command_type='finance.supplier_draft.cancel' AND o.state='committed' AND o.result->>'billId'=bill::text) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='SUPPLIER_BILL_DRAFT_CANCELLED';END IF;
 IF EXISTS(SELECT FROM crest.supplier_bill_draft_revisions d JOIN crest.accounting_periods p ON p.business_id=d.business_id AND(d.payload->>'incurredOn')::date BETWEEN p.starts_on AND p.through_on JOIN LATERAL(SELECT l.state FROM crest.accounting_period_locks l WHERE l.business_id=p.business_id AND l.period_id=p.id ORDER BY l.generation DESC LIMIT 1)latest ON true WHERE d.business_id=business AND d.bill_id=bill AND latest.state='locked') THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='ACCOUNTING_PERIOD_LOCKED';END IF;
END $writable$;
REVOKE ALL ON FUNCTION crest_private.require_supplier_original_source_writable(uuid,uuid) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_account_owner;
DO $upgrade$
DECLARE item record;routine regprocedure;source text;definition text;anchor text;
BEGIN
 FOR item IN SELECT * FROM(VALUES
 ('crest_commands.change_fictional_supplier_original(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,bigint,text,integer,jsonb)','8a41fc71a615cbd122865795cfaed222c111e157a92e27844e3fbbb3c94dbe22'),
 ('crest_commands.authorize_fictional_supplier_original_write(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid)','0f43d38191d4cece98679f63c28a80e9e8cc0657e66056f29e695df7ed6ac9af')
 ) expected(signature,digest) LOOP
  routine:=item.signature::regprocedure;
  SELECT replace(p.prosrc,E'\r\n',E'\n'),pg_get_functiondef(p.oid) INTO STRICT source,definition FROM pg_proc p WHERE p.oid=routine AND p.proowner='crest_finance_account_owner'::regrole AND p.prosecdef;
  IF encode(sha256(convert_to(source,'UTF8')),'hex')<>item.digest THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='SUPPLIER_ORIGINAL_FENCE_SOURCE_REQUIRED';END IF;
  IF item.signature LIKE 'crest_commands.change_fictional_supplier_original(%' THEN
   anchor:=' PERFORM pg_advisory_xact_lock';
   IF position(anchor IN definition)=0 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='SUPPLIER_ORIGINAL_FENCE_ANCHOR_REQUIRED';END IF;
   definition:=replace(definition,anchor,' PERFORM crest_private.lock_supplier_original_source(requested_business);'||E'\n'||anchor);
   -- A completed original request still replays after cancellation/locking.
   anchor:=' SELECT * INTO draft FROM crest.supplier_bill_draft_revisions d';
   IF position(anchor IN definition)=0 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='SUPPLIER_ORIGINAL_FENCE_ANCHOR_REQUIRED';END IF;
   definition:=replace(definition,anchor,' PERFORM crest_private.require_supplier_original_source_writable(requested_business,requested_bill);'||E'\n'||anchor);
  ELSE
   anchor:=' PERFORM set_config(''crest.business_id'',requested_business::text,true);';
   IF position(anchor IN definition)=0 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='SUPPLIER_ORIGINAL_FENCE_ANCHOR_REQUIRED';END IF;
   definition:=replace(definition,anchor,anchor||E'\n'||' PERFORM set_config(''crest.actor_id'',expected_actor::text,true); PERFORM crest_private.lock_supplier_original_source(requested_business);');
   anchor:=' PERFORM pg_advisory_xact_lock';
   IF position(anchor IN definition)=0 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='SUPPLIER_ORIGINAL_FENCE_ANCHOR_REQUIRED';END IF;
   definition:=replace(definition,anchor,' PERFORM crest_private.require_supplier_original_source_writable(requested_business,intent.bill_id);'||E'\n'||anchor);
  END IF;
  EXECUTE definition;
 END LOOP;
END $upgrade$;

-- Next exact component: supplier_duplicate_parameter_binding167
-- Held167: preserve the existing matching rules; bind input names explicitly.
RESET ROLE;
DO $binding$
DECLARE routine regprocedure:='crest_private.find_supplier_payable_duplicates(uuid,uuid,text,text,text)'::regprocedure;source text;definition text;
BEGIN
 IF (SELECT count(*) FROM supabase_migrations.schema_migrations)<>166 OR NOT EXISTS(SELECT FROM supabase_migrations.schema_migrations WHERE version='20270526185000' AND name='owner_custody_interval_history') THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='SUPPLIER_DUPLICATE_BINDING_BASE_REQUIRED';END IF;
 SELECT replace(prosrc,E'\r\n',E'\n'),pg_get_functiondef(oid) INTO STRICT source,definition FROM pg_proc WHERE oid=routine AND proowner='crest_schema_owner'::regrole AND NOT prosecdef;
 IF encode(sha256(convert_to(source,'UTF8')),'hex')<>'e7ce8564a0081c19a50d694833343fa1907558e11e028154af7efadf76935716' THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='SUPPLIER_DUPLICATE_BINDING_SOURCE_REQUIRED';END IF;
 definition:=replace(definition,'lower(document_reference)','lower($5)');
 definition:=replace(definition,'lower(vendor)','lower($4)');
 definition:=replace(definition,'original.file_sha256=source_hash','original.file_sha256=$3');
 definition:=replace(definition,'p.business_id=requested_business','p.business_id=$1');
 definition:=replace(definition,'p.bill_id<>requested_bill','p.bill_id<>$2');
 EXECUTE definition;
END $binding$;

-- Next exact component: period_close_cancelled_costs167
-- Held167: complete retained supplier cancellations for each relevant cost root.
RESET ROLE;
DO $base$ BEGIN
 IF (SELECT count(*) FROM supabase_migrations.schema_migrations)<>166 OR NOT EXISTS(SELECT FROM supabase_migrations.schema_migrations WHERE version='20270526185000' AND name='owner_custody_interval_history') OR to_regprocedure('crest_private.supplier_draft_cancellation_receipt(uuid,uuid)') IS NULL THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLOSE_CANCELLED_COST_BASE_REQUIRED';END IF;
END $base$;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.read_fictional_period_close_cost_inventory_v3(
 credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,requested_period uuid,expected_generation bigint
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on SET timezone='UTC' SET datestyle='ISO, YMD' AS $costs$
DECLARE inventory jsonb;cancellations jsonb;body jsonb;
BEGIN
 -- V2 takes UPDATE before reading opening status. Cancellation takes the same fence.
 inventory:=crest_commands.read_fictional_period_close_cost_inventory_v2($1,$2,$3,$4,$5,$6,$7,$8,$9,$10);
 SELECT coalesce(jsonb_agg(crest_private.supplier_draft_cancellation_receipt(business,o.operation_id) ORDER BY o.result->>'billId' COLLATE "C"),'[]'::jsonb) INTO cancellations
 FROM crest_private.operations o WHERE o.business_id=business AND o.command_type='finance.supplier_draft.cancel' AND o.state='committed' AND EXISTS(SELECT FROM jsonb_array_elements(inventory->'billRevisions')b WHERE b->>'billId'=o.result->>'billId');
 IF jsonb_array_length(cancellations)>10000 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='CLOSE_CANCELLED_COST_CAPACITY_REQUIRED';END IF;
 body:=(inventory-'sourceSha256')||jsonb_build_object('profile','crest.period-close-cost-inventory.v3','supplierCancellations',cancellations);
 IF octet_length(body::text)>16777216 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='CLOSE_CANCELLED_COST_CAPACITY_REQUIRED';END IF;
 RETURN body||jsonb_build_object('sourceSha256',encode(sha256(convert_to(body::text,'UTF8')),'hex'));
END $costs$;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_period_close_cost_inventory_v3(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
-- Upgrade the held review cohort atomically. Registered166 functions and cost v1/v2
-- collectors stay unchanged; their old wire formats do not claim this disposition.
DO $upgrade$
DECLARE item record;routine regprocedure;source text;definition text;
BEGIN
 FOR item IN SELECT * FROM(VALUES
 ('crest_private.close_cost_pending_items(jsonb)','a515cb0d2cd8eadc1221a4615fe68ed5ba4b90ad7c9308d45293dba8eaf4cfed','crest_schema_owner',false),
 ('crest_commands.save_fictional_close_cost_review(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,jsonb)','f982b6bdbc1bbcdd44e58a8825dd0a8458b6042b99acabcaddff61796692d57f','crest_finance_account_owner',true),
 ('crest_commands.read_fictional_close_cost_reviews(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint)','c277eeb42e660746042ede364f58f166bd6c1727075f0844344f71ec20c90e5a','crest_finance_account_owner',true),
 ('crest_commands.read_fictional_period_close_cost_duplicates(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint)','3b0849d96138c1004939f4f365d6048b01424c8071895b4af5bd0b3b9aca911c','crest_finance_account_owner',true),
 ('crest_commands.read_fictional_period_close_cost_duplicate_groups(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint)','b0e3e325b03f8c4c8f2c42f196d0d965ce7e2ab4609fd752666cbdd58a3667d2','crest_finance_account_owner',true),
 ('crest_private.close_cost_duplicate_groups(jsonb,jsonb)','bcc2fe03f4f3585739e855a2a7e4ce6f712a35e69beb0adda6ff37cc33b037d7','crest_finance_account_owner',false)
 ) expected(signature,digest,owner_name,definer) LOOP
  routine:=item.signature::regprocedure;
  SELECT replace(p.prosrc,E'\r\n',E'\n'),pg_get_functiondef(p.oid) INTO STRICT source,definition FROM pg_proc p WHERE p.oid=routine AND p.proowner=item.owner_name::regrole AND p.prosecdef=item.definer;
  IF encode(sha256(convert_to(source,'UTF8')),'hex')<>item.digest THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLOSE_CANCELLED_COST_SOURCE_REQUIRED';END IF;
  IF item.signature='crest_private.close_cost_pending_items(jsonb)' THEN
   definition:=replace(definition,'FROM bills b WHERE','FROM bills b WHERE NOT EXISTS(SELECT FROM jsonb_array_elements(coalesce(wire->''supplierCancellations'',''[]''::jsonb)) c WHERE c->>''billId''=b.value->>''billId'') AND');
  ELSIF item.signature='crest_private.close_cost_duplicate_groups(jsonb,jsonb)' THEN
   definition:=replace(definition,'costs->>''profile'' IS DISTINCT FROM ''crest.period-close-cost-inventory.v2''','(coalesce(costs->>''profile'','''') NOT IN(''crest.period-close-cost-inventory.v2'',''crest.period-close-cost-inventory.v3'') OR (costs->>''profile''=''crest.period-close-cost-inventory.v3'' AND jsonb_typeof(costs->''supplierCancellations'') IS DISTINCT FROM ''array''))');
   definition:=replace(definition,'FROM jsonb_array_elements(costs->''billRevisions''))','FROM jsonb_array_elements(costs->''billRevisions'') bv WHERE NOT EXISTS(SELECT FROM jsonb_array_elements(coalesce(costs->''supplierCancellations'',''[]''::jsonb)) c WHERE c->>''billId''=bv.value->>''billId''))');
  ELSE
   definition:=replace(definition,'crest_commands.read_fictional_period_close_cost_inventory_v2(','crest_commands.read_fictional_period_close_cost_inventory_v3(');
  END IF;
  EXECUTE definition;
 END LOOP;
END $upgrade$;

-- Next exact component: owner_supplier_cancellation_controls167
-- Held167 owner cancellation state reads. Mutation commands retain their originals.
RESET ROLE;
DO $base$ BEGIN
 IF (SELECT count(*) FROM supabase_migrations.schema_migrations)<>166 OR to_regprocedure('crest_commands.read_fictional_period_close_cost_inventory_v3(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint)') IS NULL OR to_regprocedure('crest_private.require_supplier_original_source_writable(uuid,uuid)') IS NULL THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='SUPPLIER_CANCEL_CONTROLS_BASE_REQUIRED';END IF;
END $base$;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.read_fictional_supplier_draft_cancellation(credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,bill uuid) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $state$
DECLARE revision bigint;operation uuid;result jsonb;originals jsonb;
BEGIN
 IF bill IS NULL THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='SUPPLIER_CANCEL_INPUT_REQUIRED';END IF;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);PERFORM set_config('crest.business_id',business::text,true);
 PERFORM id FROM crest_private.finance_controls WHERE business_id=business FOR SHARE;
 SELECT d.revision INTO revision FROM crest.supplier_bill_draft_revisions d WHERE d.business_id=business AND d.bill_id=bill ORDER BY d.revision DESC LIMIT 1;
 IF revision IS NULL THEN RETURN jsonb_build_object('state','absent');END IF;
 SELECT o.operation_id INTO operation FROM crest_private.operations o WHERE o.business_id=business AND o.command_type='finance.supplier_draft.cancel' AND o.state='committed' AND o.result->>'billId'=bill::text;
 SELECT coalesce(jsonb_agg(jsonb_build_object('id',o.id,'billRevision',o.bill_revision::text,'documentReference',o.document_reference,'sha256',o.file_sha256,'mediaType',o.media_type) ORDER BY o.id),'[]'::jsonb) INTO originals FROM crest.supplier_bill_originals o WHERE o.business_id=business AND o.bill_id=bill;IF jsonb_array_length(originals)>1000 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='SUPPLIER_CANCEL_CAPACITY_REQUIRED';END IF;
 IF operation IS NULL THEN result:=jsonb_build_object('state','active','originals',originals,'draft',crest_private.close_cost_original_item(business,'supplier_bill_draft',bill,revision));
 ELSE result:=jsonb_build_object('state','cancelled','originals',originals,'receipt',crest_private.supplier_draft_cancellation_receipt(business,operation));END IF;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);RETURN result;
END $state$;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_supplier_draft_cancellation(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid) FROM PUBLIC;
CREATE FUNCTION crest_commands.read_fictional_supplier_draft_cancellation_states(credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,bills uuid[]) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $states$
DECLARE bill uuid;states jsonb:='[]';
BEGIN
 IF bills IS NULL OR cardinality(bills) NOT BETWEEN 1 AND 8 OR array_position(bills,NULL) IS NOT NULL OR cardinality(bills)<>(SELECT count(DISTINCT value) FROM unnest(bills)value) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='SUPPLIER_CANCEL_INPUT_REQUIRED';END IF;
 FOREACH bill IN ARRAY bills LOOP states:=states||jsonb_build_array(crest_commands.read_fictional_supplier_draft_cancellation($1,$2,$3,$4,$5,$6,$7,$8,bill));END LOOP;
 IF octet_length(states::text)>524288 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='SUPPLIER_CANCEL_CAPACITY_REQUIRED';END IF;
 RETURN jsonb_build_object('schemaVersion',1,'businessId',business,'states',states);
END $states$;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_supplier_draft_cancellation_states(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid[]) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;

-- Next exact component: period_close_document_duplicates167
-- Held167 supplier and mixed expense/supplier original-file duplicate sources.
RESET ROLE;
DO $base$ BEGIN
 IF (SELECT count(*) FROM supabase_migrations.schema_migrations)<>166 OR to_regprocedure('crest_commands.read_fictional_period_close_cost_inventory_v3(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint)') IS NULL OR to_regprocedure('crest_private.require_supplier_original_source_writable(uuid,uuid)') IS NULL THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLOSE_DOCUMENT_DUPLICATE_BASE_REQUIRED';END IF;
END $base$;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.read_fictional_period_close_document_duplicates(
 credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,requested_period uuid,expected_generation bigint
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on SET timezone='UTC' SET datestyle='ISO, YMD' AS $documents$
DECLARE costs jsonb;duplicates jsonb;originals jsonb;groups jsonb;body jsonb;
BEGIN
 -- Both source families already take the common finance UPDATE fence.
 costs:=crest_commands.read_fictional_period_close_cost_inventory_v3($1,$2,$3,$4,$5,$6,$7,$8,$9,$10);
 duplicates:=crest_commands.read_fictional_period_close_cost_duplicates($1,$2,$3,$4,$5,$6,$7,$8,$9,$10);
 IF duplicates->>'costSourceSha256' IS DISTINCT FROM costs->>'sourceSha256' THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLOSE_DOCUMENT_DUPLICATE_SOURCE_REQUIRED';END IF;
 SELECT coalesce(jsonb_agg(jsonb_build_object('id',o.id,'billId',o.bill_id,'billRevision',o.bill_revision::text,'documentReference',o.document_reference,'sha256',o.file_sha256) ORDER BY o.id),'[]'::jsonb) INTO originals FROM crest.supplier_bill_originals o WHERE o.business_id=business AND EXISTS(SELECT FROM jsonb_array_elements(costs->'billRevisions')b WHERE b->>'billId'=o.bill_id::text);
 IF jsonb_array_length(originals)>2000 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='CLOSE_DOCUMENT_DUPLICATE_CAPACITY_REQUIRED';END IF;
 WITH expense_versions AS MATERIALIZED(SELECT value AS fact FROM jsonb_array_elements(costs->'expenseRevisions')),
 expense_heads AS(SELECT DISTINCT ON(fact->>'expenseId') fact FROM expense_versions ORDER BY fact->>'expenseId',(fact->>'revision')::bigint DESC),
 expense_facts AS(SELECT h.fact->>'expenseId' AS id,coalesce((SELECT v.fact FROM jsonb_array_elements(costs->'postedExpenses')p JOIN expense_versions v ON(v.fact->>'expenseId',v.fact->>'revision')=(p->>'expenseId',p->>'revision') WHERE p->>'expenseId'=h.fact->>'expenseId' AND p->>'paidOn'<=costs->>'throughOn'),h.fact) AS fact,EXISTS(SELECT FROM jsonb_array_elements(costs->'postedExpenses')p WHERE p->>'expenseId'=h.fact->>'expenseId' AND p->>'paidOn'<=costs->>'throughOn') AS posted FROM expense_heads h),
 receipt_heads AS(SELECT DISTINCT ON(value->'reservation'->>'receiptId') value AS receipt FROM jsonb_array_elements(duplicates->'receiptRevisions') ORDER BY value->'reservation'->>'receiptId',(value->>'receiptVersion')::bigint DESC),
 expense_files AS(SELECT r.receipt->'candidate'->'source'->>'sha256' AS sha,'expense'::text AS kind,e.id,e.fact->>'revision' AS revision,e.fact->>'operationId' AS operation,e.fact->'payload'->>'paidOn' AS on_date,e.fact->'payload'->>'amountCents' AS amount,e.fact->'payload'->>'description' AS description,e.posted,'expense_receipt'::text AS file_kind,r.receipt->'reservation'->>'receiptId' AS file_id FROM receipt_heads r JOIN expense_facts e ON e.id=r.receipt->'reservation'->>'expenseId' WHERE r.receipt->'candidate'->'source'->>'sha256' IS NOT NULL AND e.fact->'payload'->>'voided'='false' AND e.fact->'payload'->>'paidOn'<=costs->>'throughOn'),
 bill_versions AS MATERIALIZED(SELECT value AS fact FROM jsonb_array_elements(costs->'billRevisions')),
 bill_heads AS(SELECT DISTINCT ON(fact->>'billId') fact FROM bill_versions ORDER BY fact->>'billId',(fact->>'revision')::bigint DESC),
 bill_facts AS(SELECT h.fact->>'billId' AS id,coalesce((SELECT v.fact FROM jsonb_array_elements(costs->'postedBills')p JOIN bill_versions v ON(v.fact->>'billId',v.fact->>'revision')=(p->>'billId',p->>'revision') WHERE p->>'billId'=h.fact->>'billId' AND p->>'incurredOn'<=costs->>'throughOn'),h.fact) AS fact,EXISTS(SELECT FROM jsonb_array_elements(costs->'postedBills')p WHERE p->>'billId'=h.fact->>'billId' AND p->>'incurredOn'<=costs->>'throughOn') AS posted FROM bill_heads h WHERE NOT EXISTS(SELECT FROM jsonb_array_elements(costs->'supplierCancellations')c WHERE c->>'billId'=h.fact->>'billId')),
 bill_files AS(SELECT o->>'sha256' AS sha,'supplier_bill'::text AS kind,b.id,b.fact->>'revision' AS revision,b.fact->>'operationId' AS operation,b.fact->'payload'->>'incurredOn' AS on_date,b.fact->'payload'->>'grossCents' AS amount,b.fact->'payload'->>'purpose' AS description,b.posted,'supplier_original'::text AS file_kind,o->>'id' AS file_id FROM jsonb_array_elements(originals)o JOIN bill_facts b ON b.id=o->>'billId' WHERE b.fact->'payload'->>'incurredOn'<=costs->>'throughOn' AND b.fact->'payload'->>'documentReference'=o->>'documentReference'),
 all_files AS(SELECT * FROM expense_files UNION ALL SELECT * FROM bill_files),
 members AS(SELECT sha,kind,id,jsonb_build_object('kind',kind,'sourceId',id,'revision',revision,'operationId',operation,'on',on_date,'amountCents',amount,'description',description,'posted',posted,'files',jsonb_agg(jsonb_build_object('kind',file_kind,'id',file_id) ORDER BY file_kind COLLATE "C",file_id COLLATE "C")) AS member FROM all_files GROUP BY sha,kind,id,revision,operation,on_date,amount,description,posted),
 candidates AS(SELECT substr(sha,1,8)||'-'||substr(sha,9,4)||'-8'||substr(sha,14,3)||'-8'||substr(sha,18,3)||'-'||substr(sha,21,12) AS id,sha,CASE WHEN bool_or(kind='expense') THEN 'mixed_file' ELSE 'supplier_file' END AS kind,jsonb_agg(member ORDER BY members.kind COLLATE "C",members.id COLLATE "C") AS members FROM members GROUP BY sha HAVING count(*)>1 AND bool_or(kind='supplier_bill'))
 SELECT coalesce(jsonb_agg(jsonb_build_object('id',id,'sha256',sha,'kind',kind,'members',members) ORDER BY id COLLATE "C"),'[]'::jsonb) INTO groups FROM candidates;
 IF jsonb_array_length(groups)>1000 OR (SELECT count(DISTINCT value->>'id') FROM jsonb_array_elements(groups))<>jsonb_array_length(groups) THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='CLOSE_DOCUMENT_DUPLICATE_CAPACITY_REQUIRED';END IF;
 body:=jsonb_build_object('profile','crest.period-close-document-duplicates.v1','businessId',business,'periodId',requested_period,'periodGeneration',expected_generation::text,'costSourceSha256',costs->>'sourceSha256','expenseReceiptSourceSha256',duplicates->>'sourceSha256','receiptRevisions',duplicates->'receiptRevisions','supplierOriginals',originals,'groups',groups,'supplierAndMixedFilesRead',true,'completeDuplicateInventory',false,'completeExceptionInventory',false,'lockAuthorized',false);
 IF octet_length(body::text)>1048000 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='CLOSE_DOCUMENT_DUPLICATE_CAPACITY_REQUIRED';END IF;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 RETURN body||jsonb_build_object('sourceSha256',encode(sha256(convert_to(body::text,'UTF8')),'hex'));
END $documents$;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_period_close_document_duplicates(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;

-- Next exact component: period_close_document_reviews167
-- Held167 supplier/mixed document decisions; existing operations/audits, no ledger effect.
RESET ROLE;
DO $base$ BEGIN IF (SELECT count(*) FROM supabase_migrations.schema_migrations)<>166 OR to_regprocedure('crest_commands.read_fictional_period_close_document_duplicates(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint)') IS NULL THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLOSE_DOCUMENT_REVIEW_BASE_REQUIRED';END IF;END $base$;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.read_fictional_period_close_document_duplicate_groups(credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,period uuid,generation bigint) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $projection$
DECLARE documents jsonb;body jsonb;
BEGIN documents:=crest_commands.read_fictional_period_close_document_duplicates($1,$2,$3,$4,$5,$6,$7,$8,$9,$10);body:=jsonb_build_object('profile','crest.period-close-document-duplicate-groups.v1','businessId',business,'periodId',period,'periodGeneration',generation::text,'costSourceSha256',documents->>'costSourceSha256','duplicateSourceSha256',documents->>'sourceSha256','groups',documents->'groups','completeDuplicateInventory',false,'completeExceptionInventory',false,'reviewRecorded',false,'lockAuthorized',false);IF octet_length(body::text)>1048000 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='CLOSE_DOCUMENT_REVIEW_CAPACITY_REQUIRED';END IF;RETURN body||jsonb_build_object('sourceSha256',encode(sha256(convert_to(body::text,'UTF8')),'hex'));END $projection$;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_period_close_document_duplicate_groups(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
-- Held167 immutable duplicate-cost classification decisions. No money effect.
RESET ROLE;
DO $base$ BEGIN
 IF (SELECT count(*) FROM supabase_migrations.schema_migrations)<>166 OR to_regprocedure('crest_commands.read_fictional_period_close_document_duplicate_groups(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint)') IS NULL OR to_regprocedure('crest_private.close_cost_original_item(uuid,text,uuid,bigint)') IS NULL THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLOSE_DOCUMENT_DUPLICATE_REVIEW_BASE_REQUIRED';END IF;
END $base$;
SET LOCAL ROLE crest_schema_owner;
CREATE POLICY close_document_duplicate_operation_read ON crest_private.operations FOR SELECT TO crest_finance_account_owner USING(command_type IN('finance.close_document_duplicate_review.save','finance.close_document_duplicate_review.retire') AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid);
CREATE POLICY close_document_duplicate_operation_claim ON crest_private.operations FOR INSERT TO crest_finance_account_owner WITH CHECK(command_type IN('finance.close_document_duplicate_review.save','finance.close_document_duplicate_review.retire') AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND created_by=actor_id AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND schema_version=1 AND state='pending' AND origin='manual' AND import_row_id IS NULL);
CREATE POLICY close_document_duplicate_operation_finish ON crest_private.operations FOR UPDATE TO crest_finance_account_owner USING(command_type IN('finance.close_document_duplicate_review.save','finance.close_document_duplicate_review.retire') AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND state='pending') WITH CHECK(command_type IN('finance.close_document_duplicate_review.save','finance.close_document_duplicate_review.retire') AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND state='committed' AND result_schema_version=1);
CREATE POLICY close_document_duplicate_operation_integrity ON crest_private.operations FOR SELECT TO crest_finance_integrity_owner USING(command_type IN('finance.close_document_duplicate_review.save','finance.close_document_duplicate_review.retire'));
CREATE POLICY close_document_duplicate_audit_integrity ON crest_private.audit_events FOR SELECT TO crest_finance_integrity_owner USING(entity_kind='period_close_document_reviews');
CREATE POLICY close_document_duplicate_audit_append ON crest_private.audit_events FOR INSERT TO crest_finance_account_owner WITH CHECK(entity_kind='period_close_document_reviews' AND entity_id=operation_id AND entity_version=1 AND action IN('review','retire') AND origin='manual' AND import_row_id IS NULL AND reason IS NOT NULL AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND created_by=actor_id AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
CREATE UNIQUE INDEX close_document_duplicate_review_sequence ON crest_private.operations(business_id,(result->>'periodId'),(result->>'groupId'),((result->>'reviewSequence')::bigint)) WHERE command_type='finance.close_document_duplicate_review.save' AND state='committed';
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.close_document_duplicate_original_group(business uuid,reviewed_group jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $group$
DECLARE member jsonb;original jsonb;expected_member jsonb;members jsonb:='[]';file jsonb;files jsonb;seen text[]:='{}';key text;prior text:='';previous text;source_kind text;has_expense boolean:=false;has_supplier boolean:=false;sha text:=reviewed_group->>'sha256';group_id text;
BEGIN
 IF sha IS NULL OR sha!~'^[a-f0-9]{64}$' OR reviewed_group->>'kind' IS NULL OR reviewed_group->>'kind' NOT IN('supplier_file','mixed_file') OR jsonb_typeof(reviewed_group->'members') IS DISTINCT FROM 'array' OR jsonb_array_length(reviewed_group->'members') NOT BETWEEN 2 AND 2000 OR octet_length(reviewed_group::text)>60000 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLOSE_DOCUMENT_GROUP_REQUIRED';END IF;
 group_id:=substr(sha,1,8)||'-'||substr(sha,9,4)||'-8'||substr(sha,14,3)||'-8'||substr(sha,18,3)||'-'||substr(sha,21,12);
 FOR member IN SELECT value FROM jsonb_array_elements(reviewed_group->'members') LOOP
  source_kind:=member->>'kind';key:=source_kind||':'||(member->>'sourceId');
  IF source_kind IS NULL OR source_kind NOT IN('expense','supplier_bill') OR key IS NULL OR key<=prior OR jsonb_typeof(member->'posted') IS DISTINCT FROM 'boolean' OR jsonb_typeof(member->'files') IS DISTINCT FROM 'array' OR jsonb_array_length(member->'files') NOT BETWEEN 1 AND 2000 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLOSE_DOCUMENT_GROUP_REQUIRED';END IF;prior:=key;
  original:=crest_private.close_cost_original_item(business,CASE WHEN source_kind='expense' THEN 'expense_draft' ELSE 'supplier_bill_draft' END,(member->>'sourceId')::uuid,(member->>'revision')::bigint);IF original IS NULL THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLOSE_DOCUMENT_GROUP_REQUIRED';END IF;
  files:='[]';previous:='';
  FOR file IN SELECT value FROM jsonb_array_elements(member->'files') LOOP
   key:=(file->>'kind')||':'||(file->>'id');IF key IS NULL OR key<=previous OR key=ANY(seen) OR file->>'kind' IS DISTINCT FROM (CASE WHEN source_kind='expense' THEN 'expense_receipt' ELSE 'supplier_original' END) OR file IS DISTINCT FROM jsonb_build_object('kind',file->>'kind','id',(file->>'id')::uuid) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLOSE_DOCUMENT_GROUP_REQUIRED';END IF;previous:=key;seen:=array_append(seen,key);
   IF source_kind='expense' THEN
    IF NOT EXISTS(SELECT FROM crest.expense_receipt_revisions r WHERE r.business_id=business AND r.receipt_id=(file->>'id')::uuid AND r.revision=2 AND r.expense_id=(member->>'sourceId')::uuid AND r.candidate->'source'->>'sha256'=sha) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLOSE_DOCUMENT_GROUP_REQUIRED';END IF;
   ELSE
    IF NOT EXISTS(SELECT FROM crest.supplier_bill_originals o WHERE o.business_id=business AND o.id=(file->>'id')::uuid AND o.bill_id=(member->>'sourceId')::uuid AND o.file_sha256=sha AND o.document_reference=original->'payload'->>'documentReference') THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLOSE_DOCUMENT_GROUP_REQUIRED';END IF;
   END IF;files:=files||jsonb_build_array(file);
  END LOOP;
  IF source_kind='expense' THEN
   has_expense:=true;IF original->'payload'->>'voided' IS DISTINCT FROM 'false' OR ((member->>'posted')::boolean AND NOT EXISTS(SELECT FROM crest.posted_expenses p WHERE p.business_id=business AND p.expense_id=(member->>'sourceId')::uuid AND p.expense_revision=(member->>'revision')::bigint)) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLOSE_DOCUMENT_GROUP_REQUIRED';END IF;
  ELSE
   has_supplier:=true;IF (member->>'posted')::boolean AND NOT EXISTS(SELECT FROM crest.supplier_payables p WHERE p.business_id=business AND p.bill_id=(member->>'sourceId')::uuid AND p.bill_revision=(member->>'revision')::bigint) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLOSE_DOCUMENT_GROUP_REQUIRED';END IF;
  END IF;
  expected_member:=jsonb_build_object('kind',source_kind,'sourceId',(member->>'sourceId')::uuid,'revision',original->>'revision','operationId',original->>'operationId','on',original->'payload'->>(CASE WHEN source_kind='expense' THEN 'paidOn' ELSE 'incurredOn' END),'amountCents',original->'payload'->>(CASE WHEN source_kind='expense' THEN 'amountCents' ELSE 'grossCents' END),'description',original->'payload'->>(CASE WHEN source_kind='expense' THEN 'description' ELSE 'purpose' END),'posted',(member->>'posted')::boolean,'files',files);
  IF member IS DISTINCT FROM expected_member THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLOSE_DOCUMENT_GROUP_REQUIRED';END IF;members:=members||jsonb_build_array(member);
 END LOOP;
 IF NOT has_supplier OR (reviewed_group->>'kind'='mixed_file') IS DISTINCT FROM has_expense OR cardinality(seen)>4000 OR reviewed_group IS DISTINCT FROM jsonb_build_object('id',group_id,'sha256',sha,'kind',reviewed_group->>'kind','members',members) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLOSE_DOCUMENT_GROUP_REQUIRED';END IF;RETURN reviewed_group;
END $group$;
REVOKE ALL ON FUNCTION crest_private.close_document_duplicate_original_group(uuid,jsonb) FROM PUBLIC;
CREATE FUNCTION crest_private.close_document_duplicate_review_receipt(business uuid,operation uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on SET datestyle='ISO, YMD' AS $receipt$
DECLARE o record;r jsonb;prior jsonb;p crest.accounting_periods;candidate jsonb;body jsonb;expected jsonb;action_name text;
BEGIN
 SELECT q.command_type,q.state,q.schema_version,q.result_schema_version,q.result,q.actor_id,q.created_by,q.origin,q.import_row_id,q.payload_hash,q.recovery_epoch INTO STRICT o FROM crest_private.operations q WHERE q.business_id=business AND q.operation_id=operation;r:=o.result;
 IF(o.state,o.schema_version,o.result_schema_version,o.created_by,o.origin) IS DISTINCT FROM('committed'::text,1,1,o.actor_id,'manual'::text) OR o.import_row_id IS NOT NULL OR jsonb_typeof(r) IS DISTINCT FROM 'object' OR r->>'periodId' IS NULL OR r->>'groupId' IS NULL OR r->>'auditEventId' IS NULL OR r->>'reason' IS NULL OR char_length(r->>'reason') NOT BETWEEN 1 AND 1000 OR r->>'reason'<>btrim(r->>'reason') OR r->>'reason'~'[[:cntrl:]]' THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLOSE_DOCUMENT_DUPLICATE_HISTORY_REQUIRED';END IF;
 IF o.command_type='finance.close_document_duplicate_review.save' THEN
  SELECT * INTO STRICT p FROM crest.accounting_periods WHERE business_id=business AND id=(r->>'periodId')::uuid;candidate:=crest_private.close_document_duplicate_original_group(business,r->'group');
  IF candidate->>'id' IS DISTINCT FROM r->>'groupId' OR EXISTS(SELECT FROM jsonb_array_elements(candidate->'members')m WHERE(m->>'on')::date>p.through_on) OR jsonb_typeof(r->'periodGeneration') IS DISTINCT FROM 'string' OR r->>'periodGeneration'!~'^(0|[1-9][0-9]{0,18})$' OR(r->>'periodGeneration')::numeric>9223372036854775806 OR(r->>'periodGeneration')::numeric%2<>0 OR jsonb_typeof(r->'reviewSequence') IS DISTINCT FROM 'string' OR r->>'reviewSequence'!~'^[1-9][0-9]{0,18}$' OR(r->>'reviewSequence')::numeric>9223372036854775807 OR r->>'projectionSourceSha256' IS NULL OR r->>'projectionSourceSha256'!~'^[a-f0-9]{64}$' OR r->>'costSourceSha256' IS NULL OR r->>'costSourceSha256'!~'^[a-f0-9]{64}$' OR r->>'duplicateSourceSha256' IS NULL OR r->>'duplicateSourceSha256'!~'^[a-f0-9]{64}$' OR r->>'decision' IS NULL OR r->>'decision' NOT IN('distinct_costs','needs_review') OR jsonb_typeof(r->'recordedAt') IS DISTINCT FROM 'string' OR to_char((r->>'recordedAt')::timestamptz AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"') IS DISTINCT FROM r->>'recordedAt' OR jsonb_typeof(r->'evidence') IS DISTINCT FROM 'object' OR (r->'evidence')-ARRAY['reference','sha256']<>'{}'::jsonb OR NOT((r->'evidence')?&ARRAY['reference','sha256']) OR jsonb_typeof(r->'evidence'->'reference') IS DISTINCT FROM 'string' OR char_length(r->'evidence'->>'reference') NOT BETWEEN 1 AND 200 OR r->'evidence'->>'reference'<>btrim(r->'evidence'->>'reference') OR r->'evidence'->>'reference'~'[[:cntrl:]]' OR jsonb_typeof(r->'evidence'->'sha256') IS DISTINCT FROM 'string' OR r->'evidence'->>'sha256'!~'^[a-f0-9]{64}$' THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLOSE_DOCUMENT_DUPLICATE_HISTORY_REQUIRED';END IF;
  IF r->>'reviewSequence'='1' THEN IF r->'previousOperationId' IS DISTINCT FROM 'null'::jsonb THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLOSE_DOCUMENT_DUPLICATE_LINEAGE_REQUIRED';END IF;
  ELSE SELECT q.result INTO STRICT prior FROM crest_private.operations q WHERE q.business_id=business AND q.operation_id=(r->>'previousOperationId')::uuid AND q.command_type='finance.close_document_duplicate_review.save' AND q.state='committed';IF(prior->>'periodId',prior->>'groupId',(prior->>'reviewSequence')::numeric+1) IS DISTINCT FROM(r->>'periodId',r->>'groupId',(r->>'reviewSequence')::numeric) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLOSE_DOCUMENT_DUPLICATE_LINEAGE_REQUIRED';END IF;END IF;
  expected:=jsonb_build_object('schemaVersion',1,'profile','crest.period-close-document-duplicate-review.v1','businessId',business,'operationId',operation,'recoveryEpoch',o.recovery_epoch,'periodId',p.id,'periodGeneration',r->>'periodGeneration','scope',jsonb_build_object('startsOn',p.starts_on,'throughOn',p.through_on,'timeZone',p.time_zone,'openingBoundary',p.opening_boundary),'groupId',(r->>'groupId')::uuid,'reviewSequence',r->>'reviewSequence','previousOperationId',r->'previousOperationId','projectionSourceSha256',r->>'projectionSourceSha256','costSourceSha256',r->>'costSourceSha256','duplicateSourceSha256',r->>'duplicateSourceSha256','decision',r->>'decision','group',candidate,'evidence',r->'evidence','reason',r->>'reason','auditEventId',(r->>'auditEventId')::uuid,'actorId',o.actor_id,'recordedAt',r->>'recordedAt','financialPostingAuthorized',false,'lockAuthorized',false);
  body:=jsonb_build_object('periodId',p.id,'periodGeneration',r->>'periodGeneration','groupId',(r->>'groupId')::uuid,'projectionSourceSha256',r->>'projectionSourceSha256','expectedPreviousOperationId',r->'previousOperationId','decision',r->>'decision','evidence',r->'evidence','reason',r->>'reason');
  IF o.payload_hash<>encode(sha256(convert_to(jsonb_build_array(o.command_type,1,business,o.actor_id,o.recovery_epoch,body)::text,'UTF8')),'hex') THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLOSE_DOCUMENT_DUPLICATE_HISTORY_REQUIRED';END IF;action_name:='review';
 ELSIF o.command_type='finance.close_document_duplicate_review.retire' THEN
  expected:=jsonb_build_object('schemaVersion',1,'profile','crest.period-close-document-duplicate-review-retirement.v1','businessId',business,'operationId',operation,'originalEpoch',(r->>'originalEpoch')::uuid,'reviewEpoch',o.recovery_epoch,'periodId',(r->>'periodId')::uuid,'groupId',(r->>'groupId')::uuid,'reason',r->>'reason','auditEventId',(r->>'auditEventId')::uuid);
  IF o.payload_hash<>encode(sha256(convert_to(jsonb_build_array(o.command_type,1,business,o.actor_id,o.recovery_epoch,(r->>'originalEpoch')::uuid,operation,(r->>'periodId')::uuid,(r->>'groupId')::uuid,r->>'reason')::text,'UTF8')),'hex') THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLOSE_DOCUMENT_DUPLICATE_HISTORY_REQUIRED';END IF;action_name:='retire';
 ELSE RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLOSE_DOCUMENT_DUPLICATE_HISTORY_REQUIRED';END IF;
 IF r IS DISTINCT FROM expected OR EXISTS(SELECT FROM crest.atomic_finance_groups g WHERE g.business_id=business AND g.operation_id=operation) OR EXISTS(SELECT FROM crest.accounting_period_locks l WHERE l.business_id=business AND l.operation_id=operation) OR NOT EXISTS(SELECT FROM crest_private.audit_events a WHERE a.id=(r->>'auditEventId')::uuid AND a.business_id=business AND a.operation_id=operation AND a.entity_kind='period_close_document_reviews' AND a.entity_id=operation AND a.entity_version=1 AND a.action=action_name AND a.reason=r->>'reason' AND a.actor_id=o.actor_id AND a.created_by=o.actor_id AND a.origin='manual' AND a.import_row_id IS NULL AND a.delta=jsonb_build_object('schemaVersion',1,'before',NULL,'after',r)) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLOSE_DOCUMENT_DUPLICATE_HISTORY_REQUIRED';END IF;RETURN r;
END $receipt$;
REVOKE ALL ON FUNCTION crest_private.close_document_duplicate_review_receipt(uuid,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.close_document_duplicate_review_receipt(uuid,uuid) TO crest_finance_account_owner;
CREATE FUNCTION crest_private.verify_close_document_duplicate_review() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $verify$
BEGIN PERFORM crest_private.close_document_duplicate_review_receipt(NEW.business_id,NEW.operation_id);RETURN NULL;END $verify$;
REVOKE ALL ON FUNCTION crest_private.verify_close_document_duplicate_review() FROM PUBLIC;GRANT EXECUTE ON FUNCTION crest_private.verify_close_document_duplicate_review() TO crest_schema_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
SET LOCAL ROLE crest_schema_owner;
CREATE CONSTRAINT TRIGGER close_document_duplicate_review_verified AFTER INSERT OR UPDATE ON crest_private.operations DEFERRABLE INITIALLY DEFERRED FOR EACH ROW WHEN(NEW.command_type IN('finance.close_document_duplicate_review.save','finance.close_document_duplicate_review.retire') AND NEW.state='committed') EXECUTE FUNCTION crest_private.verify_close_document_duplicate_review();
RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.lock_fictional_close_document_duplicate_review_save(credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,epoch uuid) RETURNS jsonb LANGUAGE sql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $fence$ SELECT crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true) $fence$;
REVOKE ALL ON FUNCTION crest_commands.lock_fictional_close_document_duplicate_review_save(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid) FROM PUBLIC;
CREATE FUNCTION crest_commands.lookup_fictional_close_document_duplicate_review(credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,original_epoch uuid,operation uuid,period uuid,candidate uuid) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $lookup$
DECLARE saved crest_private.operations;r jsonb;
BEGIN
 IF original_epoch IS NULL OR operation IS NULL OR period IS NULL OR candidate IS NULL THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CLOSE_DOCUMENT_DUPLICATE_INPUT_REQUIRED';END IF;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id',operation::text,true);
 SELECT * INTO saved FROM crest_private.operations o WHERE o.business_id=business AND o.operation_id=$10;
 IF NOT FOUND THEN RETURN jsonb_build_object('state',CASE WHEN EXISTS(SELECT FROM crest_private.business_recovery_authorities a WHERE a.business_id=business AND a.active_epoch=original_epoch) THEN 'absent' ELSE 'review_required' END);END IF;
 IF saved.command_type NOT IN('finance.close_document_duplicate_review.save','finance.close_document_duplicate_review.retire') OR saved.state<>'committed' OR(saved.result->>'periodId',saved.result->>'groupId') IS DISTINCT FROM(period::text,candidate::text) OR(saved.command_type='finance.close_document_duplicate_review.save' AND saved.recovery_epoch<>original_epoch) OR(saved.command_type='finance.close_document_duplicate_review.retire' AND saved.result->>'originalEpoch'<>original_epoch::text) THEN RETURN jsonb_build_object('state','review_required');END IF;
 r:=crest_private.close_document_duplicate_review_receipt(business,operation);PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);RETURN jsonb_build_object('state',CASE WHEN saved.command_type='finance.close_document_duplicate_review.retire' THEN 'retired' ELSE 'committed' END,'receipt',r);
END $lookup$;
REVOKE ALL ON FUNCTION crest_commands.lookup_fictional_close_document_duplicate_review(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid) FROM PUBLIC;
CREATE FUNCTION crest_commands.save_fictional_close_document_duplicate_review(credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,epoch uuid,operation uuid,body jsonb) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on SET datestyle='ISO, YMD' AS $save$
DECLARE projection jsonb;candidate jsonb;prior jsonb;receipt jsonb;digest text;saved crest_private.operations;claimed uuid;audit uuid:=gen_random_uuid();sequence bigint;p crest.accounting_periods;
BEGIN
 IF operation IS NULL OR jsonb_typeof(body) IS DISTINCT FROM 'object' OR octet_length(body::text)>16384 OR NOT body?&ARRAY['periodId','periodGeneration','groupId','projectionSourceSha256','expectedPreviousOperationId','decision','evidence','reason'] OR body-ARRAY['periodId','periodGeneration','groupId','projectionSourceSha256','expectedPreviousOperationId','decision','evidence','reason']<>'{}'::jsonb OR body->>'periodId' IS NULL OR body->>'groupId' IS NULL OR body->>'decision' IS NULL OR body->>'decision' NOT IN('distinct_costs','needs_review') OR jsonb_typeof(body->'periodGeneration') IS DISTINCT FROM 'string' OR body->>'periodGeneration'!~'^(0|[1-9][0-9]{0,18})$' OR(body->>'periodGeneration')::numeric>9223372036854775806 OR(body->>'periodGeneration')::numeric%2<>0 OR jsonb_typeof(body->'projectionSourceSha256') IS DISTINCT FROM 'string' OR body->>'projectionSourceSha256'!~'^[a-f0-9]{64}$' OR jsonb_typeof(body->'reason') IS DISTINCT FROM 'string' OR char_length(body->>'reason') NOT BETWEEN 1 AND 1000 OR body->>'reason'<>btrim(body->>'reason') OR body->>'reason'~'[[:cntrl:]]' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CLOSE_DOCUMENT_DUPLICATE_INPUT_REQUIRED';END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id',operation::text,true);
 IF NOT EXISTS(SELECT FROM crest.memberships m WHERE(m.business_id,m.actor_id,m.role,m.active)=(business,actor,'owner',true)) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='CLOSE_DOCUMENT_DUPLICATE_OWNER_REQUIRED';END IF;
 PERFORM id FROM crest_private.finance_controls WHERE business_id=business FOR UPDATE;IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='FINANCE_ACCOUNT_SETUP_REQUIRED';END IF;
 digest:=encode(sha256(convert_to(jsonb_build_array('finance.close_document_duplicate_review.save',1,business,actor,epoch,body)::text,'UTF8')),'hex');SELECT * INTO saved FROM crest_private.operations o WHERE o.business_id=business AND o.operation_id=$10;
 IF FOUND THEN IF(saved.command_type,saved.state,saved.actor_id,saved.recovery_epoch,saved.payload_hash) IS DISTINCT FROM('finance.close_document_duplicate_review.save'::text,'committed'::text,actor,epoch,digest) THEN RETURN jsonb_build_object('state','conflict','reason','operation');END IF;RETURN jsonb_build_object('state','committed','receipt',crest_private.close_document_duplicate_review_receipt(business,operation));END IF;
 projection:=crest_commands.read_fictional_period_close_document_duplicate_groups($1,$2,$3,$4,$5,$6,$7,$8,(body->>'periodId')::uuid,(body->>'periodGeneration')::bigint);
 IF projection->>'sourceSha256'<>body->>'projectionSourceSha256' THEN RETURN jsonb_build_object('state','conflict','reason','source');END IF;
 SELECT value INTO candidate FROM jsonb_array_elements(projection->'groups') WHERE value->>'id'=body->>'groupId';IF candidate IS NULL THEN RETURN jsonb_build_object('state','conflict','reason','source');END IF;
 SELECT * INTO STRICT p FROM crest.accounting_periods WHERE business_id=business AND id=(body->>'periodId')::uuid;
 SELECT o.result INTO prior FROM crest_private.operations o WHERE o.business_id=business AND o.command_type='finance.close_document_duplicate_review.save' AND o.state='committed' AND(o.result->>'periodId',o.result->>'groupId')=(body->>'periodId',body->>'groupId') ORDER BY(o.result->>'reviewSequence')::bigint DESC LIMIT 1;
 IF prior->>'operationId' IS DISTINCT FROM body->>'expectedPreviousOperationId' THEN RETURN jsonb_build_object('state','conflict','reason','revision');END IF;
 IF(prior->>'reviewSequence')::numeric>=9223372036854775807 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='CLOSE_DOCUMENT_DUPLICATE_CAPACITY_REQUIRED';END IF;sequence:=coalesce((prior->>'reviewSequence')::bigint,0)+1;
 INSERT INTO crest_private.operations(business_id,operation_id,actor_id,command_type,schema_version,recovery_epoch,payload_hash,created_by,origin) VALUES(business,operation,actor,'finance.close_document_duplicate_review.save',1,epoch,digest,actor,'manual') ON CONFLICT(business_id,operation_id) DO NOTHING RETURNING id INTO claimed;IF claimed IS NULL THEN RETURN jsonb_build_object('state','conflict','reason','operation');END IF;
 receipt:=jsonb_build_object('schemaVersion',1,'profile','crest.period-close-document-duplicate-review.v1','businessId',business,'operationId',operation,'recoveryEpoch',epoch,'periodId',p.id,'periodGeneration',body->>'periodGeneration','scope',jsonb_build_object('startsOn',p.starts_on,'throughOn',p.through_on,'timeZone',p.time_zone,'openingBoundary',p.opening_boundary),'groupId',body->>'groupId','reviewSequence',sequence::text,'previousOperationId',body->'expectedPreviousOperationId','projectionSourceSha256',projection->>'sourceSha256','costSourceSha256',projection->>'costSourceSha256','duplicateSourceSha256',projection->>'duplicateSourceSha256','decision',body->>'decision','group',candidate,'evidence',body->'evidence','reason',body->>'reason','auditEventId',audit,'actorId',actor,'recordedAt',to_char(clock_timestamp() AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),'financialPostingAuthorized',false,'lockAuthorized',false);IF octet_length(receipt::text)>65536 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='CLOSE_DOCUMENT_DUPLICATE_CAPACITY_REQUIRED';END IF;
 INSERT INTO crest_private.audit_events(id,business_id,operation_id,actor_id,created_by,entity_kind,entity_id,entity_version,action,reason,delta,origin) VALUES(audit,business,operation,actor,actor,'period_close_document_reviews',operation,1,'review',body->>'reason',jsonb_build_object('schemaVersion',1,'before',NULL,'after',receipt),'manual');UPDATE crest_private.operations o SET state='committed',result_schema_version=1,result=receipt WHERE o.business_id=business AND o.operation_id=$10;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);RETURN jsonb_build_object('state','committed','receipt',receipt);
END $save$;
REVOKE ALL ON FUNCTION crest_commands.save_fictional_close_document_duplicate_review(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,jsonb) FROM PUBLIC;
CREATE FUNCTION crest_commands.retire_fictional_close_document_duplicate_review(credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,review_epoch uuid,original_epoch uuid,operation uuid,period uuid,candidate uuid,reason text) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $retire$
DECLARE original jsonb;receipt jsonb;claimed uuid;audit uuid:=gen_random_uuid();digest text;
BEGIN
 IF reason IS NULL OR char_length(reason) NOT BETWEEN 1 AND 1000 OR reason<>btrim(reason) OR reason~'[[:cntrl:]]' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CLOSE_DOCUMENT_DUPLICATE_INPUT_REQUIRED';END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id',operation::text,true);
 IF NOT EXISTS(SELECT FROM crest.memberships m WHERE(m.business_id,m.actor_id,m.role,m.active)=(business,actor,'owner',true)) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='CLOSE_DOCUMENT_DUPLICATE_OWNER_REQUIRED';END IF;
 PERFORM id FROM crest_private.finance_controls WHERE business_id=business FOR UPDATE;IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='FINANCE_ACCOUNT_SETUP_REQUIRED';END IF;
 original:=crest_commands.lookup_fictional_close_document_duplicate_review($1,$2,$3,$4,$5,$6,$7,$8,$10,$11,$12,$13);IF original->>'state' IN('committed','retired') THEN RETURN original;END IF;
 IF EXISTS(SELECT FROM crest_private.operations o WHERE o.business_id=business AND o.operation_id=$11) THEN RETURN jsonb_build_object('state','review_required');END IF;
 receipt:=jsonb_build_object('schemaVersion',1,'profile','crest.period-close-document-duplicate-review-retirement.v1','businessId',business,'operationId',operation,'originalEpoch',original_epoch,'reviewEpoch',review_epoch,'periodId',period,'groupId',candidate,'reason',reason,'auditEventId',audit);digest:=encode(sha256(convert_to(jsonb_build_array('finance.close_document_duplicate_review.retire',1,business,actor,review_epoch,original_epoch,operation,period,candidate,reason)::text,'UTF8')),'hex');
 INSERT INTO crest_private.operations(business_id,operation_id,actor_id,command_type,schema_version,recovery_epoch,payload_hash,created_by,origin) VALUES(business,operation,actor,'finance.close_document_duplicate_review.retire',1,review_epoch,digest,actor,'manual') ON CONFLICT(business_id,operation_id) DO NOTHING RETURNING id INTO claimed;IF claimed IS NULL THEN RETURN crest_commands.lookup_fictional_close_document_duplicate_review($1,$2,$3,$4,$5,$6,$7,$8,$10,$11,$12,$13);END IF;
 INSERT INTO crest_private.audit_events(id,business_id,operation_id,actor_id,created_by,entity_kind,entity_id,entity_version,action,reason,delta,origin) VALUES(audit,business,operation,actor,actor,'period_close_document_reviews',operation,1,'retire',reason,jsonb_build_object('schemaVersion',1,'before',NULL,'after',receipt),'manual');UPDATE crest_private.operations o SET state='committed',result_schema_version=1,result=receipt WHERE o.business_id=business AND o.operation_id=$11;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);RETURN jsonb_build_object('state','retired','receipt',receipt);
END $retire$;
REVOKE ALL ON FUNCTION crest_commands.retire_fictional_close_document_duplicate_review(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,uuid,text) FROM PUBLIC;
CREATE FUNCTION crest_commands.read_fictional_close_document_duplicate_reviews(credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,period uuid,generation bigint) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $register$
DECLARE projection jsonb;candidate jsonb;latest jsonb;result_rows jsonb:='[]';current_source boolean;body jsonb;
BEGIN
 projection:=crest_commands.read_fictional_period_close_document_duplicate_groups($1,$2,$3,$4,$5,$6,$7,$8,$9,$10);
 FOR candidate IN SELECT value FROM jsonb_array_elements(projection->'groups') LOOP
  latest:=NULL;SELECT crest_private.close_document_duplicate_review_receipt(business,o.operation_id) INTO latest FROM crest_private.operations o WHERE o.business_id=business AND o.command_type='finance.close_document_duplicate_review.save' AND o.state='committed' AND(o.result->>'periodId',o.result->>'groupId')=(period::text,candidate->>'id') ORDER BY(o.result->>'reviewSequence')::bigint DESC LIMIT 1;
  current_source:=coalesce(latest->>'periodGeneration'=generation::text AND latest->>'projectionSourceSha256'=projection->>'sourceSha256' AND latest->'group'=candidate,false);
  result_rows:=result_rows||jsonb_build_array(jsonb_build_object('groupId',candidate->>'id','reviewOperationId',latest->>'operationId','reviewSequence',coalesce(latest->>'reviewSequence','0'),'decision',latest->>'decision','reviewGeneration',latest->>'periodGeneration','reviewProjectionSourceSha256',latest->>'projectionSourceSha256','sourceCurrent',current_source,'distinctApproved',coalesce(current_source AND latest->>'decision'='distinct_costs',false)));
 END LOOP;
 body:=jsonb_build_object('profile','crest.period-close-document-duplicate-reviews.v1','businessId',business,'periodId',period,'periodGeneration',generation::text,'projectionSourceSha256',projection->>'sourceSha256','costSourceSha256',projection->>'costSourceSha256','duplicateSourceSha256',projection->>'duplicateSourceSha256','rows',result_rows,'allCandidatesReviewed',NOT EXISTS(SELECT FROM jsonb_array_elements(result_rows)x WHERE x->>'distinctApproved'<>'true'),'completeDuplicateInventory',false,'completeExceptionInventory',false,'lockAuthorized',false);
 IF octet_length(body::text)>1048000 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='CLOSE_DOCUMENT_DUPLICATE_CAPACITY_REQUIRED';END IF;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);RETURN body||jsonb_build_object('sourceSha256',encode(sha256(convert_to(body::text,'UTF8')),'hex'));
END $register$;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_close_document_duplicate_reviews(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;

-- Next exact component: supplier_expense_cancellation167
-- Held167: retain a typed expense when cancelling an unposted duplicate supplier bill.
-- Same cancellation operation family: existing uniqueness/posting/file fences continue to apply.
RESET ROLE;
DO $base$ BEGIN
 IF (SELECT count(*) FROM supabase_migrations.schema_migrations)<>166 OR NOT EXISTS(SELECT FROM supabase_migrations.schema_migrations WHERE version='20270526185000' AND name='owner_custody_interval_history') THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='SUPPLIER_EXPENSE_CANCEL_BASE_REQUIRED';END IF;
END $base$;
DO $guard$
DECLARE routine regprocedure;item record;
BEGIN
 FOR item IN SELECT * FROM(VALUES
 ('crest_private.supplier_draft_cancellation_receipt(uuid,uuid)','f55c4ec8ff85633844dec5af1a92d30e7ac1cc9ed6b280412f0574b559931a35','crest_finance_integrity_owner'),
 ('crest_commands.cancel_fictional_supplier_bill_draft(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,jsonb)','eb66deaea4d48a59622c0b960ce6ea1f43c959fd2471cbee3479842ab81e7589','crest_finance_account_owner')
 ) AS expected(signature,sha,owner_name) LOOP
 routine:=to_regprocedure(item.signature);
 IF routine IS NULL OR NOT EXISTS(SELECT FROM pg_proc p WHERE p.oid=routine AND pg_get_userbyid(p.proowner)=item.owner_name AND p.prosecdef AND p.proconfig @> ARRAY['search_path=pg_catalog, pg_temp','row_security=on'] AND encode(sha256(convert_to(replace(p.prosrc,E'\r\n',E'\n'),'UTF8')),'hex')=item.sha) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='SUPPLIER_EXPENSE_CANCEL_EXACT_BASE_REQUIRED';END IF;
 END LOOP;
END $guard$;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.supplier_expense_cancellation_receipt(business uuid,operation uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on SET datestyle='ISO, YMD' AS $receipt$
DECLARE o record;r jsonb;original jsonb;retained jsonb;expected jsonb;body jsonb;digest text;action_name text;
BEGIN
 SELECT q.command_type,q.state,q.schema_version,q.result_schema_version,q.result,q.actor_id,q.created_by,q.origin,q.import_row_id,q.payload_hash,q.recovery_epoch INTO STRICT o FROM crest_private.operations q WHERE q.business_id=business AND q.operation_id=operation;r:=o.result;
 IF(o.state,o.schema_version,o.result_schema_version,o.created_by,o.origin) IS DISTINCT FROM('committed'::text,1,1,o.actor_id,'manual'::text) OR o.import_row_id IS NOT NULL OR jsonb_typeof(r) IS DISTINCT FROM 'object' OR jsonb_typeof(r->'billId') IS DISTINCT FROM 'string' OR jsonb_typeof(r->'revision') IS DISTINCT FROM 'string' OR r->>'revision'!~'^[1-9][0-9]{0,18}$' OR(r->>'revision')::numeric>9223372036854775807 OR r->>'auditEventId' IS NULL OR jsonb_typeof(r->'reason') IS DISTINCT FROM 'string' OR char_length(r->>'reason') NOT BETWEEN 1 AND 1000 OR r->>'reason'<>btrim(r->>'reason') OR r->>'reason'~'[[:cntrl:]]' THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='SUPPLIER_CANCEL_HISTORY_REQUIRED';END IF;
 IF o.command_type='finance.supplier_draft.cancel' AND r->>'profile'='crest.supplier-bill-expense-duplicate-cancellation.v1' THEN
  IF jsonb_typeof(r->'retainedExpenseId') IS DISTINCT FROM 'string' OR jsonb_typeof(r->'retainedRevision') IS DISTINCT FROM 'string' OR r->>'retainedRevision'!~'^[1-9][0-9]{0,18}$' OR(r->>'retainedRevision')::numeric>9223372036854775807 OR jsonb_typeof(r->'recordedAt') IS DISTINCT FROM 'string' OR to_char((r->>'recordedAt')::timestamptz AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"') IS DISTINCT FROM r->>'recordedAt' OR jsonb_typeof(r->'evidence') IS DISTINCT FROM 'object' OR (r->'evidence')-ARRAY['reference','sha256']<>'{}'::jsonb OR NOT((r->'evidence')?&ARRAY['reference','sha256']) OR jsonb_typeof(r->'evidence'->'reference') IS DISTINCT FROM 'string' OR char_length(r->'evidence'->>'reference') NOT BETWEEN 1 AND 200 OR r->'evidence'->>'reference'<>btrim(r->'evidence'->>'reference') OR r->'evidence'->>'reference'~'[[:cntrl:]]' OR jsonb_typeof(r->'evidence'->'sha256') IS DISTINCT FROM 'string' OR r->'evidence'->>'sha256'!~'^[a-f0-9]{64}$' THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='SUPPLIER_CANCEL_HISTORY_REQUIRED';END IF;
  original:=crest_private.close_cost_original_item(business,'supplier_bill_draft',(r->>'billId')::uuid,(r->>'revision')::bigint);retained:=crest_private.close_cost_original_item(business,'expense_draft',(r->>'retainedExpenseId')::uuid,(r->>'retainedRevision')::bigint);
  IF original IS NULL OR retained IS NULL OR retained->'payload'->>'voided' IS DISTINCT FROM 'false' OR EXISTS(SELECT FROM crest.supplier_payables p WHERE p.business_id=business AND p.bill_id=(r->>'billId')::uuid) OR EXISTS(SELECT FROM crest.supplier_bill_draft_revisions d WHERE d.business_id=business AND d.bill_id=(r->>'billId')::uuid AND d.revision>(r->>'revision')::bigint) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='SUPPLIER_CANCEL_SOURCE_REQUIRED';END IF;
  expected:=jsonb_build_object('schemaVersion',1,'profile','crest.supplier-bill-expense-duplicate-cancellation.v1','businessId',business,'operationId',operation,'recoveryEpoch',o.recovery_epoch,'billId',(r->>'billId')::uuid,'revision',r->>'revision','retainedExpenseId',(r->>'retainedExpenseId')::uuid,'retainedRevision',r->>'retainedRevision','draft',original,'retainedExpense',retained,'evidence',r->'evidence','reason',r->>'reason','actorId',o.actor_id,'recordedAt',r->>'recordedAt','auditEventId',(r->>'auditEventId')::uuid,'financialPostingAuthorized',false);
  body:=jsonb_build_object('billId',(r->>'billId')::uuid,'revision',r->>'revision','retainedExpenseId',(r->>'retainedExpenseId')::uuid,'retainedRevision',r->>'retainedRevision','evidence',r->'evidence','reason',r->>'reason');digest:=encode(sha256(convert_to(jsonb_build_array(o.command_type,1,business,o.actor_id,o.recovery_epoch,body)::text,'UTF8')),'hex');action_name:='review';
 ELSE RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='SUPPLIER_CANCEL_HISTORY_REQUIRED';END IF;
 IF octet_length(r::text)>65536 OR r IS DISTINCT FROM expected OR o.payload_hash IS DISTINCT FROM digest OR EXISTS(SELECT FROM crest.atomic_finance_groups g WHERE g.business_id=business AND g.operation_id=operation) OR NOT EXISTS(SELECT FROM crest_private.audit_events a WHERE a.id=(r->>'auditEventId')::uuid AND a.business_id=business AND a.operation_id=operation AND a.entity_kind='supplier_draft_cancellations' AND a.entity_id=operation AND a.entity_version=1 AND a.action=action_name AND a.reason=r->>'reason' AND a.actor_id=o.actor_id AND a.created_by=o.actor_id AND a.origin='manual' AND a.import_row_id IS NULL AND a.delta=jsonb_build_object('schemaVersion',1,'before',NULL,'after',r)) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='SUPPLIER_CANCEL_HISTORY_REQUIRED';END IF;RETURN r;
END $receipt$;
REVOKE ALL ON FUNCTION crest_private.supplier_expense_cancellation_receipt(uuid,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.supplier_expense_cancellation_receipt(uuid,uuid) TO crest_finance_account_owner;
CREATE OR REPLACE FUNCTION crest_private.supplier_draft_cancellation_receipt(business uuid,operation uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on SET datestyle='ISO, YMD' AS $receipt$
DECLARE o record;r jsonb;original jsonb;retained jsonb;expected jsonb;body jsonb;digest text;action_name text;
BEGIN
 SELECT q.command_type,q.state,q.schema_version,q.result_schema_version,q.result,q.actor_id,q.created_by,q.origin,q.import_row_id,q.payload_hash,q.recovery_epoch INTO STRICT o FROM crest_private.operations q WHERE q.business_id=business AND q.operation_id=operation;r:=o.result;
 IF o.command_type='finance.supplier_draft.cancel' AND r->>'profile'='crest.supplier-bill-expense-duplicate-cancellation.v1' THEN RETURN crest_private.supplier_expense_cancellation_receipt(business,operation);END IF;
 IF(o.state,o.schema_version,o.result_schema_version,o.created_by,o.origin) IS DISTINCT FROM('committed'::text,1,1,o.actor_id,'manual'::text) OR o.import_row_id IS NOT NULL OR jsonb_typeof(r) IS DISTINCT FROM 'object' OR jsonb_typeof(r->'billId') IS DISTINCT FROM 'string' OR jsonb_typeof(r->'revision') IS DISTINCT FROM 'string' OR r->>'revision'!~'^[1-9][0-9]{0,18}$' OR(r->>'revision')::numeric>9223372036854775807 OR r->>'auditEventId' IS NULL OR jsonb_typeof(r->'reason') IS DISTINCT FROM 'string' OR char_length(r->>'reason') NOT BETWEEN 1 AND 1000 OR r->>'reason'<>btrim(r->>'reason') OR r->>'reason'~'[[:cntrl:]]' THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='SUPPLIER_CANCEL_HISTORY_REQUIRED';END IF;
 IF o.command_type='finance.supplier_draft.cancel' THEN
  IF jsonb_typeof(r->'retainedBillId') IS DISTINCT FROM 'string' OR r->>'retainedBillId'=r->>'billId' OR jsonb_typeof(r->'retainedRevision') IS DISTINCT FROM 'string' OR r->>'retainedRevision'!~'^[1-9][0-9]{0,18}$' OR(r->>'retainedRevision')::numeric>9223372036854775807 OR jsonb_typeof(r->'recordedAt') IS DISTINCT FROM 'string' OR to_char((r->>'recordedAt')::timestamptz AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"') IS DISTINCT FROM r->>'recordedAt' OR jsonb_typeof(r->'evidence') IS DISTINCT FROM 'object' OR (r->'evidence')-ARRAY['reference','sha256']<>'{}'::jsonb OR NOT((r->'evidence')?&ARRAY['reference','sha256']) OR jsonb_typeof(r->'evidence'->'reference') IS DISTINCT FROM 'string' OR char_length(r->'evidence'->>'reference') NOT BETWEEN 1 AND 200 OR r->'evidence'->>'reference'<>btrim(r->'evidence'->>'reference') OR r->'evidence'->>'reference'~'[[:cntrl:]]' OR jsonb_typeof(r->'evidence'->'sha256') IS DISTINCT FROM 'string' OR r->'evidence'->>'sha256'!~'^[a-f0-9]{64}$' THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='SUPPLIER_CANCEL_HISTORY_REQUIRED';END IF;
  original:=crest_private.close_cost_original_item(business,'supplier_bill_draft',(r->>'billId')::uuid,(r->>'revision')::bigint);retained:=crest_private.close_cost_original_item(business,'supplier_bill_draft',(r->>'retainedBillId')::uuid,(r->>'retainedRevision')::bigint);
  IF original IS NULL OR retained IS NULL OR EXISTS(SELECT FROM crest.supplier_payables p WHERE p.business_id=business AND p.bill_id=(r->>'billId')::uuid) OR EXISTS(SELECT FROM crest.supplier_bill_draft_revisions d WHERE d.business_id=business AND d.bill_id=(r->>'billId')::uuid AND d.revision>(r->>'revision')::bigint) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='SUPPLIER_CANCEL_SOURCE_REQUIRED';END IF;
  expected:=jsonb_build_object('schemaVersion',1,'profile','crest.supplier-bill-duplicate-cancellation.v1','businessId',business,'operationId',operation,'recoveryEpoch',o.recovery_epoch,'billId',(r->>'billId')::uuid,'revision',r->>'revision','retainedBillId',(r->>'retainedBillId')::uuid,'retainedRevision',r->>'retainedRevision','draft',original,'retainedDraft',retained,'evidence',r->'evidence','reason',r->>'reason','actorId',o.actor_id,'recordedAt',r->>'recordedAt','auditEventId',(r->>'auditEventId')::uuid,'financialPostingAuthorized',false);
  body:=jsonb_build_object('billId',(r->>'billId')::uuid,'revision',r->>'revision','retainedBillId',(r->>'retainedBillId')::uuid,'retainedRevision',r->>'retainedRevision','evidence',r->'evidence','reason',r->>'reason');digest:=encode(sha256(convert_to(jsonb_build_array(o.command_type,1,business,o.actor_id,o.recovery_epoch,body)::text,'UTF8')),'hex');action_name:='review';
 ELSIF o.command_type='finance.supplier_draft.cancel_retire' THEN
  IF jsonb_typeof(r->'originalEpoch') IS DISTINCT FROM 'string' THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='SUPPLIER_CANCEL_HISTORY_REQUIRED';END IF;
  expected:=jsonb_build_object('schemaVersion',1,'profile','crest.supplier-bill-cancellation-retirement.v1','businessId',business,'operationId',operation,'originalEpoch',(r->>'originalEpoch')::uuid,'reviewEpoch',o.recovery_epoch,'billId',(r->>'billId')::uuid,'revision',r->>'revision','reason',r->>'reason','auditEventId',(r->>'auditEventId')::uuid);digest:=encode(sha256(convert_to(jsonb_build_array(o.command_type,1,business,o.actor_id,o.recovery_epoch,(r->>'originalEpoch')::uuid,operation,(r->>'billId')::uuid,r->>'revision',r->>'reason')::text,'UTF8')),'hex');action_name:='retire';
 ELSE RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='SUPPLIER_CANCEL_HISTORY_REQUIRED';END IF;
 IF octet_length(r::text)>65536 OR r IS DISTINCT FROM expected OR o.payload_hash IS DISTINCT FROM digest OR EXISTS(SELECT FROM crest.atomic_finance_groups g WHERE g.business_id=business AND g.operation_id=operation) OR NOT EXISTS(SELECT FROM crest_private.audit_events a WHERE a.id=(r->>'auditEventId')::uuid AND a.business_id=business AND a.operation_id=operation AND a.entity_kind='supplier_draft_cancellations' AND a.entity_id=operation AND a.entity_version=1 AND a.action=action_name AND a.reason=r->>'reason' AND a.actor_id=o.actor_id AND a.created_by=o.actor_id AND a.origin='manual' AND a.import_row_id IS NULL AND a.delta=jsonb_build_object('schemaVersion',1,'before',NULL,'after',r)) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='SUPPLIER_CANCEL_HISTORY_REQUIRED';END IF;RETURN r;
END $receipt$;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.cancel_fictional_supplier_bill_duplicate_expense(credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,epoch uuid,operation uuid,body jsonb) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on SET datestyle='ISO, YMD' AS $cancel$
DECLARE target crest.supplier_bill_draft_revisions;retained crest.expense_revisions;saved crest_private.operations;digest text;receipt jsonb;claimed uuid;audit uuid:=gen_random_uuid();
BEGIN
 IF operation IS NULL OR jsonb_typeof(body) IS DISTINCT FROM 'object' OR octet_length(body::text)>8192 OR NOT body?&ARRAY['billId','revision','retainedExpenseId','retainedRevision','evidence','reason'] OR body-ARRAY['billId','revision','retainedExpenseId','retainedRevision','evidence','reason']<>'{}'::jsonb OR jsonb_typeof(body->'billId') IS DISTINCT FROM 'string' OR jsonb_typeof(body->'retainedExpenseId') IS DISTINCT FROM 'string' OR jsonb_typeof(body->'revision') IS DISTINCT FROM 'string' OR body->>'revision'!~'^[1-9][0-9]{0,18}$' OR(body->>'revision')::numeric>9223372036854775807 OR jsonb_typeof(body->'retainedRevision') IS DISTINCT FROM 'string' OR body->>'retainedRevision'!~'^[1-9][0-9]{0,18}$' OR(body->>'retainedRevision')::numeric>9223372036854775807 OR jsonb_typeof(body->'reason') IS DISTINCT FROM 'string' OR char_length(body->>'reason') NOT BETWEEN 1 AND 1000 OR body->>'reason'<>btrim(body->>'reason') OR body->>'reason'~'[[:cntrl:]]' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='SUPPLIER_CANCEL_INPUT_REQUIRED';END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id',operation::text,true);
 IF NOT EXISTS(SELECT FROM crest.memberships m WHERE(m.business_id,m.actor_id,m.role,m.active)=(business,actor,'owner',true)) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='SUPPLIER_CANCEL_OWNER_REQUIRED';END IF;
 PERFORM id FROM crest_private.finance_controls WHERE business_id=business FOR UPDATE;IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='FINANCE_ACCOUNT_SETUP_REQUIRED';END IF;
 digest:=encode(sha256(convert_to(jsonb_build_array('finance.supplier_draft.cancel',1,business,actor,epoch,body)::text,'UTF8')),'hex');SELECT * INTO saved FROM crest_private.operations o WHERE o.business_id=business AND o.operation_id=$10;
 IF FOUND THEN IF(saved.command_type,saved.state,saved.actor_id,saved.recovery_epoch,saved.payload_hash) IS DISTINCT FROM('finance.supplier_draft.cancel'::text,'committed'::text,actor,epoch,digest) THEN RETURN jsonb_build_object('state','conflict','reason','operation');END IF;RETURN jsonb_build_object('state','committed','receipt',crest_private.supplier_draft_cancellation_receipt(business,operation));END IF;
 SELECT * INTO target FROM crest.supplier_bill_draft_revisions d WHERE d.business_id=business AND d.bill_id=(body->>'billId')::uuid ORDER BY d.revision DESC LIMIT 1;
 SELECT * INTO retained FROM crest.expense_revisions d WHERE d.business_id=business AND d.expense_id=(body->>'retainedExpenseId')::uuid ORDER BY d.revision DESC LIMIT 1;
 IF target.revision IS DISTINCT FROM(body->>'revision')::bigint OR retained.revision IS DISTINCT FROM(body->>'retainedRevision')::bigint THEN RETURN jsonb_build_object('state','conflict','reason','revision');END IF;
 IF retained.payload->>'voided' IS DISTINCT FROM 'false' THEN RETURN jsonb_build_object('state','conflict','reason','revision');END IF;
 IF EXISTS(SELECT FROM crest.supplier_payables p WHERE p.business_id=business AND p.bill_id=target.bill_id) THEN RETURN jsonb_build_object('state','conflict','reason','posted');END IF;
 IF EXISTS(SELECT FROM crest_private.operations o WHERE o.business_id=business AND o.command_type='finance.supplier_draft.cancel' AND o.state='committed' AND o.result->>'billId' =target.bill_id::text) THEN RETURN jsonb_build_object('state','conflict','reason','cancelled');END IF;
 IF EXISTS(SELECT FROM crest.supplier_bill_draft_revisions d JOIN crest.accounting_periods p ON p.business_id=d.business_id AND(d.payload->>'incurredOn')::date BETWEEN p.starts_on AND p.through_on JOIN LATERAL(SELECT l.state FROM crest.accounting_period_locks l WHERE l.business_id=p.business_id AND l.period_id=p.id ORDER BY l.generation DESC LIMIT 1)latest ON true WHERE d.business_id=business AND d.bill_id=target.bill_id AND latest.state='locked') THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='ACCOUNTING_PERIOD_LOCKED';END IF;
 INSERT INTO crest_private.operations(business_id,operation_id,actor_id,command_type,schema_version,recovery_epoch,payload_hash,created_by,origin) VALUES(business,operation,actor,'finance.supplier_draft.cancel',1,epoch,digest,actor,'manual') ON CONFLICT(business_id,operation_id) DO NOTHING RETURNING id INTO claimed;IF claimed IS NULL THEN RETURN jsonb_build_object('state','conflict','reason','operation');END IF;
 receipt:=jsonb_build_object('schemaVersion',1,'profile','crest.supplier-bill-expense-duplicate-cancellation.v1','businessId',business,'operationId',operation,'recoveryEpoch',epoch,'billId',target.bill_id,'revision',target.revision::text,'retainedExpenseId',retained.expense_id,'retainedRevision',retained.revision::text,'draft',crest_private.close_cost_original_item(business,'supplier_bill_draft',target.bill_id,target.revision),'retainedExpense',crest_private.close_cost_original_item(business,'expense_draft',retained.expense_id,retained.revision),'evidence',body->'evidence','reason',body->>'reason','actorId',actor,'recordedAt',to_char(clock_timestamp() AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),'auditEventId',audit,'financialPostingAuthorized',false);
 INSERT INTO crest_private.audit_events(id,business_id,operation_id,actor_id,created_by,entity_kind,entity_id,entity_version,action,reason,delta,origin) VALUES(audit,business,operation,actor,actor,'supplier_draft_cancellations',operation,1,'review',body->>'reason',jsonb_build_object('schemaVersion',1,'before',NULL,'after',receipt),'manual');UPDATE crest_private.operations o SET state='committed',result_schema_version=1,result=receipt WHERE o.business_id=business AND o.operation_id=$10;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);RETURN jsonb_build_object('state','committed','receipt',receipt);
END $cancel$;
REVOKE ALL ON FUNCTION crest_commands.cancel_fictional_supplier_bill_duplicate_expense(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,jsonb) FROM PUBLIC;
CREATE OR REPLACE FUNCTION crest_commands.cancel_fictional_supplier_bill_draft(credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,epoch uuid,operation uuid,body jsonb) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on SET datestyle='ISO, YMD' AS $cancel$
DECLARE target crest.supplier_bill_draft_revisions;retained crest.supplier_bill_draft_revisions;saved crest_private.operations;digest text;receipt jsonb;claimed uuid;audit uuid:=gen_random_uuid();
BEGIN
 IF body?'retainedExpenseId' THEN RETURN crest_commands.cancel_fictional_supplier_bill_duplicate_expense($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11);END IF;
 IF operation IS NULL OR jsonb_typeof(body) IS DISTINCT FROM 'object' OR octet_length(body::text)>8192 OR NOT body?&ARRAY['billId','revision','retainedBillId','retainedRevision','evidence','reason'] OR body-ARRAY['billId','revision','retainedBillId','retainedRevision','evidence','reason']<>'{}'::jsonb OR jsonb_typeof(body->'billId') IS DISTINCT FROM 'string' OR jsonb_typeof(body->'retainedBillId') IS DISTINCT FROM 'string' OR body->>'billId'=body->>'retainedBillId' OR jsonb_typeof(body->'revision') IS DISTINCT FROM 'string' OR body->>'revision'!~'^[1-9][0-9]{0,18}$' OR(body->>'revision')::numeric>9223372036854775807 OR jsonb_typeof(body->'retainedRevision') IS DISTINCT FROM 'string' OR body->>'retainedRevision'!~'^[1-9][0-9]{0,18}$' OR(body->>'retainedRevision')::numeric>9223372036854775807 OR jsonb_typeof(body->'reason') IS DISTINCT FROM 'string' OR char_length(body->>'reason') NOT BETWEEN 1 AND 1000 OR body->>'reason'<>btrim(body->>'reason') OR body->>'reason'~'[[:cntrl:]]' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='SUPPLIER_CANCEL_INPUT_REQUIRED';END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id',operation::text,true);
 IF NOT EXISTS(SELECT FROM crest.memberships m WHERE(m.business_id,m.actor_id,m.role,m.active)=(business,actor,'owner',true)) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='SUPPLIER_CANCEL_OWNER_REQUIRED';END IF;
 PERFORM id FROM crest_private.finance_controls WHERE business_id=business FOR UPDATE;IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='FINANCE_ACCOUNT_SETUP_REQUIRED';END IF;
 digest:=encode(sha256(convert_to(jsonb_build_array('finance.supplier_draft.cancel',1,business,actor,epoch,body)::text,'UTF8')),'hex');SELECT * INTO saved FROM crest_private.operations o WHERE o.business_id=business AND o.operation_id=$10;
 IF FOUND THEN IF(saved.command_type,saved.state,saved.actor_id,saved.recovery_epoch,saved.payload_hash) IS DISTINCT FROM('finance.supplier_draft.cancel'::text,'committed'::text,actor,epoch,digest) THEN RETURN jsonb_build_object('state','conflict','reason','operation');END IF;RETURN jsonb_build_object('state','committed','receipt',crest_private.supplier_draft_cancellation_receipt(business,operation));END IF;
 SELECT * INTO target FROM crest.supplier_bill_draft_revisions d WHERE d.business_id=business AND d.bill_id=(body->>'billId')::uuid ORDER BY d.revision DESC LIMIT 1;
 SELECT * INTO retained FROM crest.supplier_bill_draft_revisions d WHERE d.business_id=business AND d.bill_id=(body->>'retainedBillId')::uuid ORDER BY d.revision DESC LIMIT 1;
 IF target.revision IS DISTINCT FROM(body->>'revision')::bigint OR retained.revision IS DISTINCT FROM(body->>'retainedRevision')::bigint THEN RETURN jsonb_build_object('state','conflict','reason','revision');END IF;
 IF EXISTS(SELECT FROM crest.supplier_payables p WHERE p.business_id=business AND p.bill_id=target.bill_id) THEN RETURN jsonb_build_object('state','conflict','reason','posted');END IF;
 IF EXISTS(SELECT FROM crest_private.operations o WHERE o.business_id=business AND o.command_type='finance.supplier_draft.cancel' AND o.state='committed' AND o.result->>'billId' IN(target.bill_id::text,retained.bill_id::text)) THEN RETURN jsonb_build_object('state','conflict','reason','cancelled');END IF;
 IF EXISTS(SELECT FROM crest.supplier_bill_draft_revisions d JOIN crest.accounting_periods p ON p.business_id=d.business_id AND(d.payload->>'incurredOn')::date BETWEEN p.starts_on AND p.through_on JOIN LATERAL(SELECT l.state FROM crest.accounting_period_locks l WHERE l.business_id=p.business_id AND l.period_id=p.id ORDER BY l.generation DESC LIMIT 1)latest ON true WHERE d.business_id=business AND d.bill_id=target.bill_id AND latest.state='locked') THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='ACCOUNTING_PERIOD_LOCKED';END IF;
 INSERT INTO crest_private.operations(business_id,operation_id,actor_id,command_type,schema_version,recovery_epoch,payload_hash,created_by,origin) VALUES(business,operation,actor,'finance.supplier_draft.cancel',1,epoch,digest,actor,'manual') ON CONFLICT(business_id,operation_id) DO NOTHING RETURNING id INTO claimed;IF claimed IS NULL THEN RETURN jsonb_build_object('state','conflict','reason','operation');END IF;
 receipt:=jsonb_build_object('schemaVersion',1,'profile','crest.supplier-bill-duplicate-cancellation.v1','businessId',business,'operationId',operation,'recoveryEpoch',epoch,'billId',target.bill_id,'revision',target.revision::text,'retainedBillId',retained.bill_id,'retainedRevision',retained.revision::text,'draft',crest_private.close_cost_original_item(business,'supplier_bill_draft',target.bill_id,target.revision),'retainedDraft',crest_private.close_cost_original_item(business,'supplier_bill_draft',retained.bill_id,retained.revision),'evidence',body->'evidence','reason',body->>'reason','actorId',actor,'recordedAt',to_char(clock_timestamp() AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),'auditEventId',audit,'financialPostingAuthorized',false);
 INSERT INTO crest_private.audit_events(id,business_id,operation_id,actor_id,created_by,entity_kind,entity_id,entity_version,action,reason,delta,origin) VALUES(audit,business,operation,actor,actor,'supplier_draft_cancellations',operation,1,'review',body->>'reason',jsonb_build_object('schemaVersion',1,'before',NULL,'after',receipt),'manual');UPDATE crest_private.operations o SET state='committed',result_schema_version=1,result=receipt WHERE o.business_id=business AND o.operation_id=$10;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);RETURN jsonb_build_object('state','committed','receipt',receipt);
END $cancel$;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;

-- Next exact component: period_close_owner_ownership167
-- Held167: retained unknown ownership evidence is nonposting and nonwaivable.
RESET ROLE;
DO $base$ BEGIN
 IF (SELECT count(*) FROM supabase_migrations.schema_migrations)<>166 OR NOT EXISTS(SELECT FROM supabase_migrations.schema_migrations WHERE version='20270526185000' AND name='owner_custody_interval_history') THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLOSE_OWNERSHIP_BASE_REQUIRED';END IF;
END $base$;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.read_fictional_period_close_owner_ownership_inventory(credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,requested_period uuid,expected_generation bigint) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on SET timezone='UTC' SET datestyle='ISO, YMD' AS $inventory$
DECLARE auth jsonb;period crest.accounting_periods;generation bigint;rows jsonb;body jsonb;root_count bigint;revision_count bigint;content_bytes numeric;
BEGIN
 IF requested_period IS NULL OR expected_generation IS NULL OR expected_generation<0 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='PERIOD_CLOSE_INPUT_REQUIRED';END IF;
 auth:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);PERFORM set_config('crest.business_id',business::text,true);
 PERFORM id FROM crest_private.finance_controls WHERE business_id=business FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_NOT_READY';END IF;
 SELECT p.* INTO period FROM crest.accounting_periods p WHERE p.business_id=business AND p.id=requested_period;
 IF NOT FOUND OR period.time_zone IS DISTINCT FROM auth->>'timezone' THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='PERIOD_CLOSE_SCOPE_REQUIRED';END IF;
 SELECT coalesce(max(l.generation),0) INTO generation FROM crest.accounting_period_locks l WHERE l.business_id=business AND l.period_id=requested_period;
 IF generation<>expected_generation THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='PERIOD_CLOSE_GENERATION_CONFLICT';END IF;
 -- Include all histories for a root ever relevant by the boundary, including
 -- moved-out dates, resolved personal exclusions and archived channels.
 SELECT count(DISTINCT r.envelope_id),count(*),coalesce(sum(octet_length(r.content::text)),0) INTO root_count,revision_count,content_bytes
 FROM crest.owner_external_evidence_revisions r WHERE r.business_id=business AND EXISTS(SELECT FROM crest.owner_external_evidence_revisions prior WHERE prior.business_id=business AND prior.envelope_id=r.envelope_id AND (prior.content->>'externalOn')::date<=period.through_on);
 IF root_count>1000 OR revision_count>2000 OR content_bytes>768000 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='CLOSE_OWNERSHIP_CAPACITY_REQUIRED';END IF;
 SELECT coalesce(jsonb_agg(jsonb_build_object('envelopeId',e.id,'channelId',e.channel_id,'identity',jsonb_build_object('namespace',e.id_namespace,'id',e.external_id),'revisions',(SELECT jsonb_agg(jsonb_build_object('id',r.id,'sequence',r.sequence::text,'previousRevisionId',r.previous_revision_id,'channelVersionId',r.channel_version_id,'content',r.content) ORDER BY r.sequence) FROM crest.owner_external_evidence_revisions r WHERE r.business_id=business AND r.envelope_id=e.id)) ORDER BY e.id),'[]'::jsonb) INTO rows
 FROM crest.owner_external_envelopes e WHERE e.business_id=business AND EXISTS(SELECT FROM crest.owner_external_evidence_revisions prior WHERE prior.business_id=business AND prior.envelope_id=e.id AND (prior.content->>'externalOn')::date<=period.through_on);
 body:=jsonb_build_object('profile','crest.period-close-owner-ownership-inventory.v1','businessId',business,'periodId',period.id,'periodGeneration',generation::text,'periodState',CASE WHEN generation%2=1 THEN 'locked' ELSE 'open' END,'startsOn',period.starts_on,'throughOn',period.through_on,'timeZone',period.time_zone,'rows',rows,'knownOwnershipEvidenceRead',true,'missingEvidenceCoverageVerified',false,'externalMatchingVerified',false,'completeExceptionInventory',false,'postingAuthorized',false,'lockAuthorized',false,'lockPerformed',false);
 IF octet_length(body::text)>1048000 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='CLOSE_OWNERSHIP_CAPACITY_REQUIRED';END IF;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 RETURN body||jsonb_build_object('sourceSha256',encode(sha256(convert_to(body::text,'UTF8')),'hex'));
END $inventory$;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_period_close_owner_ownership_inventory(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;

-- Next exact component: period_close_custody_reviews167
-- Held167: period-specific retained custody reviews. No close or posting authority.
RESET ROLE;
DO $base$ BEGIN
 IF (SELECT count(*) FROM supabase_migrations.schema_migrations)<>166 OR NOT EXISTS(SELECT FROM supabase_migrations.schema_migrations WHERE version='20270526185000' AND name='owner_custody_interval_history') THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLOSE_CUSTODY_BASE_REQUIRED';END IF;
END $base$;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.read_fictional_period_close_custody_reviews(credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,requested_period uuid,expected_generation bigint) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on SET timezone='UTC' SET datestyle='ISO, YMD' AS $inventory$
DECLARE auth jsonb;period crest.accounting_periods;generation bigint;channels jsonb;reviews jsonb;body jsonb;candidate record;receipt jsonb;status jsonb;version_count bigint;review_count bigint;source_bytes numeric;
BEGIN
 IF requested_period IS NULL OR expected_generation IS NULL OR expected_generation<0 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='PERIOD_CLOSE_INPUT_REQUIRED';END IF;
 auth:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);PERFORM set_config('crest.business_id',business::text,true);
 PERFORM id FROM crest_private.finance_controls WHERE business_id=business FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_NOT_READY';END IF;
 SELECT p.* INTO period FROM crest.accounting_periods p WHERE p.business_id=business AND p.id=requested_period;
 IF NOT FOUND OR period.time_zone IS DISTINCT FROM auth->>'timezone' THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='PERIOD_CLOSE_SCOPE_REQUIRED';END IF;
 SELECT coalesce(max(l.generation),0) INTO generation FROM crest.accounting_period_locks l WHERE l.business_id=business AND l.period_id=requested_period;
 IF generation<>expected_generation THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='PERIOD_CLOSE_GENERATION_CONFLICT';END IF;
 SELECT count(*) INTO version_count FROM crest.money_channel_versions v WHERE v.business_id=business AND v.ownership_scope='mixed_personal' AND v.effective_from<=period.through_on;
 SELECT count(*),coalesce(sum(octet_length(r.source_snapshot::text)),0) INTO review_count,source_bytes FROM (
  SELECT i.source_snapshot FROM crest.owner_custody_initial_reviews i WHERE i.business_id=business AND i.through_on BETWEEN period.starts_on AND period.through_on AND NOT EXISTS(SELECT FROM crest.owner_custody_initial_reviews later WHERE later.business_id=business AND later.prior_review_id=i.id)
  UNION ALL
  SELECT i.source_snapshot FROM crest.owner_custody_interval_reviews i WHERE i.business_id=business AND i.through_on BETWEEN period.starts_on AND period.through_on AND NOT EXISTS(SELECT FROM crest.owner_custody_interval_reviews later WHERE later.business_id=business AND later.prior_review_id=i.id)
 ) r;
 IF version_count>512 OR review_count>128 OR source_bytes>768000 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='CLOSE_CUSTODY_CAPACITY_REQUIRED';END IF;
 -- Retain archived channel histories. Inactive channels can still hold business money.
 SELECT coalesce(jsonb_agg(jsonb_build_object('id',v.id,'channelId',v.channel_id,'version',v.version::text,'effectiveFrom',v.effective_from,'accountId',v.account_id,'ownerId',v.owner_actor_id,'kind',v.kind,'active',v.active) ORDER BY v.channel_id,v.version),'[]'::jsonb) INTO channels FROM crest.money_channel_versions v WHERE v.business_id=business AND v.ownership_scope='mixed_personal' AND v.effective_from<=period.through_on;
 reviews:='[]'::jsonb;
 FOR candidate IN
  SELECT 'initial'::text AS family,i.id,i.channel_id,i.through_on FROM crest.owner_custody_initial_reviews i WHERE i.business_id=business AND i.through_on BETWEEN period.starts_on AND period.through_on AND NOT EXISTS(SELECT FROM crest.owner_custody_initial_reviews later WHERE later.business_id=business AND later.prior_review_id=i.id)
  UNION ALL
  SELECT 'interval'::text,i.id,i.channel_id,i.through_on FROM crest.owner_custody_interval_reviews i WHERE i.business_id=business AND i.through_on BETWEEN period.starts_on AND period.through_on AND NOT EXISTS(SELECT FROM crest.owner_custody_interval_reviews later WHERE later.business_id=business AND later.prior_review_id=i.id)
  ORDER BY family,id
 LOOP
  IF candidate.family='initial' THEN receipt:=crest_private.custody_initial_review_receipt(business,candidate.id);status:=crest_private.custody_initial_review_current(business,candidate.id);
  ELSE receipt:=crest_private.custody_interval_review_receipt(business,candidate.id);status:=crest_private.custody_interval_review_current(business,candidate.id);END IF;
  reviews:=reviews||jsonb_build_array(jsonb_build_object('family',candidate.family,'receipt',receipt,'status',status));
 END LOOP;
 body:=jsonb_build_object('profile','crest.period-close-custody-reviews.v1','businessId',business,'periodId',period.id,'periodGeneration',generation::text,'periodState',CASE WHEN generation%2=1 THEN 'locked' ELSE 'open' END,'startsOn',period.starts_on,'throughOn',period.through_on,'timeZone',period.time_zone,'channels',channels,'reviews',reviews,'retainedReviewInventoryRead',true,'sourceCompletenessVerified',false,'externalCoverageVerified',false,'completeExceptionInventory',false,'postingAuthorized',false,'lockAuthorized',false,'lockPerformed',false);
 IF octet_length(body::text)>1048000 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='CLOSE_CUSTODY_CAPACITY_REQUIRED';END IF;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 RETURN body||jsonb_build_object('sourceSha256',encode(sha256(convert_to(body::text,'UTF8')),'hex'));
END $inventory$;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_period_close_custody_reviews(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;

-- Next exact component: period_close_owner_balances167
-- Held167: source-derived owner custody and obligation balances, no lock authority.
RESET ROLE;
DO $base$ BEGIN
 IF (SELECT count(*) FROM supabase_migrations.schema_migrations)<>166 OR NOT EXISTS(SELECT FROM supabase_migrations.schema_migrations WHERE version='20270526185000' AND name='owner_custody_interval_history') THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_CLOSE_BASE_REQUIRED';END IF;
 IF NOT EXISTS(SELECT FROM pg_proc WHERE oid=to_regprocedure('crest_commands.read_fictional_period_close_balance_controls_v5(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint)') AND proowner='crest_finance_account_owner'::regrole AND prosecdef AND encode(sha256(convert_to(replace(prosrc,E'\r\n',E'\n'),'UTF8')),'hex')='182c13b3ea2b66af8f696623f5353a76f80a7359930cf4d16684626004d7e4ab') THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_CLOSE_V5_BASELINE_REQUIRED';END IF;
END $base$;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.read_fictional_period_close_balance_controls_v6(credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,requested_period uuid,expected_generation bigint) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $controls$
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
 PERFORM crest_private.verify_owner_report_sources(business,as_of);
 WITH owner_activity AS MATERIALIZED (
  -- Opening custody and opening obligations are already in openingCents.
  SELECT m.event_id,m.account_id,CASE WHEN m.direction='increase' THEN m.cents::numeric ELSE -m.cents::numeric END AS cents,m.id AS source_id,'custody'::text AS kind
  FROM crest.owner_custody_movements m JOIN crest.financial_events e ON(e.business_id,e.id)=(m.business_id,m.event_id)
  WHERE m.business_id=business AND m.flow<>'opening' AND e.effective_on<=as_of
  UNION ALL
  SELECT o.event_id,o.account_id,-o.cents::numeric,o.id,'obligation' FROM crest.owner_obligations o JOIN crest.financial_events e ON(e.business_id,e.id)=(o.business_id,o.event_id)
  WHERE o.business_id=business AND o.source_opening_component_id IS NULL AND e.effective_on<=as_of
  UNION ALL
  SELECT e.id,o.account_id,x.cents::numeric,x.id,'settlement' FROM crest.owner_obligation_consumptions x JOIN crest.owner_obligations o ON(o.business_id,o.id)=(x.business_id,x.obligation_id)
  JOIN crest.financial_events e ON(e.business_id,e.owner_settlement_id)=(x.business_id,x.settlement_id) WHERE x.business_id=business AND e.effective_on<=as_of
  UNION ALL
  SELECT e.id,o.account_id,x.cents::numeric,x.id,'correction' FROM crest.owner_funding_correction_consumptions x JOIN crest.owner_obligations o ON(o.business_id,o.id)=(x.business_id,x.obligation_id)
  JOIN crest.financial_events e ON(e.business_id,e.owner_funding_correction_id)=(x.business_id,x.source_correction_id) WHERE x.business_id=business AND e.effective_on<=as_of
 ),owner_totals AS (SELECT account_id,sum(cents) AS cents,count(*) AS n FROM owner_activity GROUP BY account_id
 ),lines AS MATERIALIZED (
  SELECT l.account_id,l.debit_cents,l.credit_cents,l.opening_component_id,l.money_movement_id,l.purpose,e.effective_on,
   (l.opening_component_id IS NOT NULL OR l.money_movement_id IS NOT NULL OR
    (l.opening_component_id IS NULL AND l.money_movement_id IS NULL AND EXISTS(SELECT FROM owner_activity m WHERE m.kind='custody' AND m.source_id=l.custody_movement_id AND m.event_id=e.id AND m.account_id=l.account_id AND m.cents=l.debit_cents::numeric-l.credit_cents::numeric)) OR
    (l.opening_component_id IS NULL AND l.money_movement_id IS NULL AND l.custody_movement_id IS NULL AND l.purpose IN('expense_owner_funding','money_account_fee_personal','owner_repayment','owner_correction_payable','owner_correction_payable_opening')
     AND EXISTS(SELECT FROM crest.accounts a WHERE a.business_id=business AND a.id=l.account_id AND a.control_kind='due_owner')
     AND EXISTS(SELECT FROM owner_activity o WHERE o.kind<>'custody' AND o.event_id=e.id AND o.account_id=l.account_id)
     AND (SELECT sum(z.debit_cents::numeric-z.credit_cents::numeric) FROM crest.journal_lines z JOIN crest.journal_entries zj ON(zj.business_id,zj.id)=(z.business_id,z.entry_id)
      WHERE z.business_id=business AND zj.event_id=e.id AND z.account_id=l.account_id AND z.opening_component_id IS NULL AND z.money_movement_id IS NULL AND z.custody_movement_id IS NULL AND z.purpose IN('expense_owner_funding','money_account_fee_personal','owner_repayment','owner_correction_payable','owner_correction_payable_opening'))
      =(SELECT sum(o.cents) FROM owner_activity o WHERE o.kind<>'custody' AND o.event_id=e.id AND o.account_id=l.account_id)) OR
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
   coalesce(m.cents,0) AS money_cents,coalesce(m.n,0) AS money_count,coalesce(ow.cents,0) AS owner_cents,coalesce(ow.n,0) AS owner_count,coalesce(c.cents,0) AS correction_cents,
   coalesce(c.n,0) AS correction_count,coalesce(t.cents,0) AS transfer_cents,coalesce(t.n,0) AS transfer_count,coalesce(l.uncovered,0) AS uncovered,coalesce(l.period_count,0) AS period_count,
   EXISTS(SELECT FROM crest.money_channel_versions ch WHERE ch.business_id=business AND ch.account_id=a.id
    AND ch.effective_from<=as_of AND ch.active AND ch.kind IN('cash','checks') AND NOT EXISTS(
     SELECT FROM crest.money_channel_versions later WHERE later.business_id=ch.business_id AND later.channel_id=ch.channel_id
      AND later.effective_from>ch.effective_from AND later.effective_from<=as_of)) AS physical_channel
  FROM crest.accounts a JOIN LATERAL(SELECT r.name FROM crest.account_versions r WHERE(r.business_id,r.account_id)=(a.business_id,a.id) ORDER BY r.version DESC LIMIT 1)v ON true
  LEFT JOIN owner_totals ow ON ow.account_id=a.id LEFT JOIN ledger l ON l.account_id=a.id LEFT JOIN opening o ON o.account_id=a.id LEFT JOIN money m ON m.account_id=a.id LEFT JOIN corrections c ON c.account_id=a.id LEFT JOIN transfers t ON t.account_id=a.id
  WHERE a.business_id=business AND(a.control_kind IN('tax_payable','cash','checks','transfer_transit','owner_custody','fixed_asset','accumulated_depreciation','prepaid','debt','due_owner')
   OR(a.control_kind IS NULL AND a.account_type IN('asset','liability')))
   AND((a.created_at AT TIME ZONE period.time_zone)::date<=as_of OR l.account_id IS NOT NULL OR o.account_id IS NOT NULL OR m.account_id IS NOT NULL
    OR EXISTS(SELECT FROM crest.money_channel_versions ch WHERE ch.business_id=business AND ch.account_id=a.id AND ch.effective_from<=as_of))
  ORDER BY a.id LIMIT 513
 ) SELECT coalesce(jsonb_agg(jsonb_build_object('accountId',x.id,'code',x.code,'name',x.name,'controlKind',x.control_kind,'normalSide',x.normal_side,'accountType',x.account_type,'reportRole',x.report_role,
  'requirement',x.requirement,'bookCents',x.book::text,'openingCents',x.opening_cents::text,'openingComponentCount',x.opening_count::text,
  'ownerCents',x.owner_cents::text,'ownerSourceCount',x.owner_count::text,'moneyCents',x.money_cents::text,'moneyMovementCount',x.money_count::text,'recordingErrorCents',x.correction_cents::text,'recordingErrorCount',x.correction_count::text,
  'transferCents',x.transfer_cents::text,'transferLegCount',x.transfer_count::text,
  'periodLineCount',x.period_count::text,'uncoveredLineCount',CASE WHEN x.control_kind='tax_payable' THEN NULL ELSE x.uncovered::text END,
  'sourceCents',CASE WHEN x.control_kind='tax_payable' THEN NULL ELSE(x.opening_cents+x.money_cents+x.correction_cents+x.transfer_cents+x.owner_cents)::text END,
  'sourceState',CASE WHEN x.control_kind='tax_payable' THEN 'kernel_verified' WHEN x.uncovered>0 THEN 'unavailable'
   WHEN x.book<>x.opening_cents+x.money_cents+x.correction_cents+x.transfer_cents+x.owner_cents THEN 'mismatch'
   WHEN x.control_kind IN('cash','owner_custody','transfer_transit') AND x.book<0 THEN 'economic_violation' ELSE 'matched' END,
  'activePhysicalChannel',x.physical_channel,'evidenceRequired',x.book<>0 OR x.opening_count>0 OR x.period_count>0 OR x.physical_channel
 ) ORDER BY x.id),'[]'::jsonb) INTO rows FROM candidates x;
 IF jsonb_array_length(rows)>512 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='PERIOD_CLOSE_INVENTORY_CAPACITY_REQUIRED'; END IF;
 body:=jsonb_build_object('profile','crest.period-close-balance-control-inventory.v3','businessId',business,'periodId',period.id,
  'periodGeneration',current_generation::text,'periodState',CASE WHEN current_generation%2=1 THEN 'locked' ELSE 'open' END,
  'startsOn',period.starts_on,'throughOn',period.through_on,'timeZone',period.time_zone,'asOfOn',as_of,'observedBusinessOn',today,
  'periodElapsed',period.through_on<today,'rows',rows,'arithmeticInventoryComplete',true,'taxArithmeticVerified',true,
  'physicalEvidenceVerified',false,'classificationReviewVerified',false,'completeExceptionInventory',false,'lockAuthorized',false,'lockPerformed',false);
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 RETURN body||jsonb_build_object('sourceSha256',encode(sha256(convert_to((body-'observedBusinessOn')::text,'UTF8')),'hex'));
END $controls$;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_period_close_balance_controls_v6(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint) FROM PUBLIC;
CREATE FUNCTION crest_commands.save_fictional_period_close_physical_count_v167(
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
 inventory:=crest_commands.read_fictional_period_close_balance_controls_v6($1,$2,$3,$4,$5,$6,$7,$8,(body->>'periodId')::uuid,(body->>'periodGeneration')::bigint);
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
REVOKE ALL ON FUNCTION crest_commands.save_fictional_period_close_physical_count_v167(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,bigint,jsonb) FROM PUBLIC;
CREATE FUNCTION crest_commands.read_fictional_period_close_physical_counts_v167(
 credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,requested_period uuid,expected_generation bigint
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $read$
DECLARE inventory jsonb;rows jsonb;body jsonb;
BEGIN
 inventory:=crest_commands.read_fictional_period_close_balance_controls_v6($1,$2,$3,$4,$5,$6,$7,$8,$9,$10);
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
REVOKE ALL ON FUNCTION crest_commands.read_fictional_period_close_physical_counts_v167(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint) FROM PUBLIC;
CREATE FUNCTION crest_commands.read_fictional_period_close_physical_count_history_v167(
 credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,requested_period uuid,expected_generation bigint,
 requested_account uuid,before_revision bigint,page_size integer
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $history$
DECLARE inventory jsonb;rows jsonb;body jsonb;more boolean;latest bigint;
BEGIN
 IF requested_account IS NULL OR page_size IS NULL OR page_size NOT BETWEEN 1 AND 50 OR(before_revision IS NOT NULL AND before_revision<1) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='PERIOD_CLOSE_COUNT_REVIEW_REQUIRED'; END IF;
 inventory:=crest_commands.read_fictional_period_close_balance_controls_v6($1,$2,$3,$4,$5,$6,$7,$8,$9,$10);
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
REVOKE ALL ON FUNCTION crest_commands.read_fictional_period_close_physical_count_history_v167(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint,uuid,bigint,integer) FROM PUBLIC;
CREATE FUNCTION crest_commands.save_fictional_period_close_work_review_v167(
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
 IF body->>'itemKind'='balance_account' THEN workflow:=crest_commands.read_fictional_period_close_balance_controls_v6($1,$2,$3,$4,$5,$6,$7,$8,(body->>'periodId')::uuid,(body->>'periodGeneration')::bigint);ELSE workflow:=crest_commands.read_fictional_period_close_workflow_inventory($1,$2,$3,$4,$5,$6,$7,$8,(body->>'periodId')::uuid,(body->>'periodGeneration')::bigint);END IF;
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
REVOKE ALL ON FUNCTION crest_commands.save_fictional_period_close_work_review_v167(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,jsonb) FROM PUBLIC;
CREATE FUNCTION crest_commands.read_fictional_period_close_work_review_history_v167(
 credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,
 period uuid,generation bigint,kind text,item uuid,before_sequence bigint
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $history$
DECLARE workflow jsonb;current_item jsonb;latest bigint;head uuid;rows jsonb;more boolean;cursor bigint;result jsonb;
BEGIN
 IF item IS NULL OR kind IS NULL OR kind NOT IN('pending_draft','unbilled_work','balance_account') OR(before_sequence IS NOT NULL AND before_sequence<1) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CLOSE_WORK_HISTORY_REQUIRED';END IF;
 IF kind='balance_account' THEN workflow:=crest_commands.read_fictional_period_close_balance_controls_v6($1,$2,$3,$4,$5,$6,$7,$8,$9,$10);ELSE workflow:=crest_commands.read_fictional_period_close_workflow_inventory($1,$2,$3,$4,$5,$6,$7,$8,$9,$10);END IF;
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
REVOKE ALL ON FUNCTION crest_commands.read_fictional_period_close_work_review_history_v167(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint,text,uuid,bigint) FROM PUBLIC;
CREATE FUNCTION crest_commands.read_fictional_period_close_balance_reviews_v167(
 credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,
 period uuid,generation bigint
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $inventory$
DECLARE inventory jsonb;rows jsonb;body jsonb;
BEGIN
 inventory:=crest_commands.read_fictional_period_close_balance_controls_v6($1,$2,$3,$4,$5,$6,$7,$8,$9,$10);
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
REVOKE ALL ON FUNCTION crest_commands.read_fictional_period_close_balance_reviews_v167(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;

-- Next exact component: owner_custody_initial_history167
-- Held167 read-only owner review history on exact registered166.
-- No source schema/registry adoption or period-close authority is implied.
RESET ROLE;
DO $baseline$ BEGIN
 IF (SELECT count(*) FROM supabase_migrations.schema_migrations)<>166 OR NOT EXISTS(SELECT FROM supabase_migrations.schema_migrations WHERE version='20270526185000' AND name='owner_custody_interval_history') OR to_regclass('crest.owner_custody_initial_reviews') IS NULL OR to_regprocedure('crest_commands.read_fictional_owner_custody_initial_review_history(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint)') IS NOT NULL THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='CUSTODY_INITIAL_HISTORY_BASELINE_REQUIRED';END IF;
END $baseline$;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.read_fictional_owner_custody_initial_review_history(credential_hash bytea,expected_session uuid,expected_actor uuid,expected_issuer text,expected_subject uuid,expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,requested_channel uuid,before_sequence bigint) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on SET timezone='UTC' SET datestyle='ISO, YMD' AS $history$
DECLARE rows jsonb;has_more boolean;result jsonb;
BEGIN
 IF requested_channel IS NULL OR before_sequence IS NOT NULL AND before_sequence<1 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_INITIAL_HISTORY_INPUT_REQUIRED';END IF;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 PERFORM set_config('crest.business_id',requested_business::text,true);
 WITH candidates AS MATERIALIZED(
  SELECT r.* FROM crest.owner_custody_initial_reviews r WHERE r.business_id=requested_business AND r.channel_id=requested_channel AND(before_sequence IS NULL OR r.sequence<before_sequence) ORDER BY r.sequence DESC LIMIT 26
 ),page AS(SELECT * FROM candidates ORDER BY sequence DESC LIMIT 25)
 SELECT coalesce((SELECT jsonb_agg(jsonb_build_object('reviewId',id,'operationId',operation_id,'recoveryEpoch',recovery_epoch,'sequence',sequence::text,'channelId',channel_id,'cutoverOn',cutover_on::text,'throughOn',through_on::text,'priorReviewId',prior_review_id,'reason',body->>'reason','createdAt',to_char(created_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"')) ORDER BY sequence DESC) FROM page),'[]'::jsonb),(SELECT count(*)>25 FROM candidates) INTO rows,has_more;
 result:=jsonb_build_object('schemaVersion',1,'businessId',requested_business,'channelId',requested_channel,'beforeSequence',before_sequence::text,'rows',rows,'hasMore',has_more);
 IF octet_length(result::text)>262144 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='CUSTODY_INITIAL_HISTORY_LIMIT';END IF;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 RETURN result;
END $history$;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_owner_custody_initial_review_history(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;

-- Next exact component: period_close_owner_matching167
-- Held167: current retained owner observations, not proof of missing activity.
RESET ROLE;
DO $base$ BEGIN
 IF (SELECT count(*) FROM supabase_migrations.schema_migrations)<>166 OR NOT EXISTS(SELECT FROM supabase_migrations.schema_migrations WHERE version='20270526185000' AND name='owner_custody_interval_history') THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLOSE_OWNER_MATCHING_BASE_REQUIRED';END IF;
END $base$;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.read_fictional_period_close_owner_matching(credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,requested_period uuid,expected_generation bigint) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on SET timezone='UTC' SET datestyle='ISO, YMD' AS $inventory$
DECLARE auth jsonb;period crest.accounting_periods;generation bigint;selected record;workspace jsonb;link crest.owner_external_alias_actions;canonical jsonb;rows jsonb:='[]'::jsonb;body jsonb;root_count bigint;content_bytes numeric;
BEGIN
 IF requested_period IS NULL OR expected_generation IS NULL OR expected_generation<0 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='PERIOD_CLOSE_INPUT_REQUIRED';END IF;
 auth:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);PERFORM set_config('crest.business_id',business::text,true);
 PERFORM id FROM crest_private.finance_controls WHERE business_id=business FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_NOT_READY';END IF;
 SELECT p.* INTO period FROM crest.accounting_periods p WHERE p.business_id=business AND p.id=requested_period;
 IF NOT FOUND OR period.time_zone IS DISTINCT FROM auth->>'timezone' THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='PERIOD_CLOSE_SCOPE_REQUIRED';END IF;
 SELECT coalesce(max(l.generation),0) INTO generation FROM crest.accounting_period_locks l WHERE l.business_id=business AND l.period_id=requested_period;
 IF generation<>expected_generation THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='PERIOD_CLOSE_GENERATION_CONFLICT';END IF;
 SELECT count(DISTINCT r.envelope_id),coalesce(sum(octet_length(r.content::text)),0) INTO root_count,content_bytes FROM crest.owner_external_evidence_revisions r WHERE r.business_id=business AND EXISTS(SELECT FROM crest.owner_external_evidence_revisions prior WHERE prior.business_id=business AND prior.envelope_id=r.envelope_id AND (prior.content->>'externalOn')::date BETWEEN period.starts_on AND period.through_on);
 IF root_count>1000 OR content_bytes>768000 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='CLOSE_OWNER_MATCHING_CAPACITY_REQUIRED';END IF;
 FOR selected IN SELECT r.envelope_id,min((r.content->>'externalOn')::date) AS first_relevant_on FROM crest.owner_external_evidence_revisions r WHERE r.business_id=business AND (r.content->>'externalOn')::date BETWEEN period.starts_on AND period.through_on GROUP BY r.envelope_id ORDER BY r.envelope_id LOOP
  -- Reuse the registered correction/alias-aware status calculation. Discard
  -- candidate components; this inventory retains originals and current status.
  workspace:=crest_private.owner_external_match_workspace_data(business,selected.envelope_id,period.starts_on,period.through_on);
  IF workspace->>'schemaVersion'<>'3' OR workspace->>'state'<>'workspace' THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLOSE_OWNER_MATCHING_SOURCE_REQUIRED';END IF;
  IF(SELECT count(*) FROM crest.owner_external_alias_actions a WHERE a.business_id=business AND a.alias_envelope_id=selected.envelope_id AND a.action_kind='link' AND NOT EXISTS(SELECT FROM crest.owner_external_alias_actions released WHERE released.business_id=business AND released.target_link_id=a.id))>1 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLOSE_OWNER_MATCHING_ALIAS_REQUIRED';END IF;
  SELECT a.* INTO link FROM crest.owner_external_alias_actions a WHERE a.business_id=business AND a.alias_envelope_id=selected.envelope_id AND a.action_kind='link' AND NOT EXISTS(SELECT FROM crest.owner_external_alias_actions released WHERE released.business_id=business AND released.target_link_id=a.id);
  canonical:=NULL;
  IF FOUND THEN SELECT crest_private.owner_external_evidence_snapshot(business,r.id) INTO canonical FROM crest.owner_external_evidence_revisions r WHERE r.business_id=business AND r.envelope_id=link.canonical_envelope_id ORDER BY r.sequence DESC LIMIT 1;END IF;
  rows:=rows||jsonb_build_array(jsonb_build_object('envelopeId',selected.envelope_id,'firstRelevantOn',selected.first_relevant_on,'snapshot',workspace->'snapshot','activeMatch',workspace->'activeMatch','matchingState',workspace->'matchingState','correctionAffectedMatch',workspace->'correctionAffectedMatch','aliasAffectedMatch',workspace->'aliasAffectedMatch','aliasSourceLinked',workspace->'aliasSourceLinked','activeAlias',CASE WHEN link.id IS NOT NULL THEN crest_private.owner_external_alias_action_receipt(business,link.id) ELSE NULL END,'canonicalSnapshot',canonical));
  IF octet_length(rows::text)>6291456 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='CLOSE_OWNER_MATCHING_CAPACITY_REQUIRED';END IF;
 END LOOP;
 body:=jsonb_build_object('profile','crest.period-close-owner-matching.v1','businessId',business,'periodId',period.id,'periodGeneration',generation::text,'periodState',CASE WHEN generation%2=1 THEN 'locked' ELSE 'open' END,'startsOn',period.starts_on,'throughOn',period.through_on,'timeZone',period.time_zone,'rows',rows,'retainedMatchingInventoryRead',true,'externalCoverageVerified',false,'sourceCompletenessVerified',false,'completeExceptionInventory',false,'postingAuthorized',false,'lockAuthorized',false,'lockPerformed',false);
 IF octet_length(body::text)>7340032 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='CLOSE_OWNER_MATCHING_CAPACITY_REQUIRED';END IF;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 RETURN body||jsonb_build_object('sourceSha256',encode(sha256(convert_to(body::text,'UTF8')),'hex'));
END $inventory$;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_period_close_owner_matching(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;

-- Next exact component: period_close_tax_classifications167
-- Held167: explicit posted tax decisions, never inferred taxability or legal advice.
RESET ROLE;
DO $base$ BEGIN
 IF (SELECT count(*) FROM supabase_migrations.schema_migrations)<>166 OR NOT EXISTS(SELECT FROM supabase_migrations.schema_migrations WHERE version='20270526185000' AND name='owner_custody_interval_history') THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLOSE_TAX_SOURCE_BASE_REQUIRED';END IF;
END $base$;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.read_fictional_period_close_tax_classifications(credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,requested_period uuid,expected_generation bigint) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on SET timezone='UTC' SET datestyle='ISO, YMD' AS $inventory$
DECLARE auth jsonb;period crest.accounting_periods;generation bigint;as_of_on date;profiles jsonb;costs jsonb;body jsonb;invoice_count bigint;tip_count bigint;
BEGIN
 IF requested_period IS NULL OR expected_generation IS NULL OR expected_generation<0 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='PERIOD_CLOSE_INPUT_REQUIRED';END IF;
 auth:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);PERFORM set_config('crest.business_id',business::text,true);
 PERFORM id FROM crest_private.finance_controls WHERE business_id=business FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_NOT_READY';END IF;
 SELECT p.* INTO period FROM crest.accounting_periods p WHERE p.business_id=business AND p.id=requested_period;
 IF NOT FOUND OR period.time_zone IS DISTINCT FROM auth->>'timezone' THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='PERIOD_CLOSE_SCOPE_REQUIRED';END IF;
 SELECT coalesce(max(l.generation),0) INTO generation FROM crest.accounting_period_locks l WHERE l.business_id=business AND l.period_id=requested_period;
 IF generation<>expected_generation THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='PERIOD_CLOSE_GENERATION_CONFLICT';END IF;
 as_of_on:=least(period.through_on,(clock_timestamp() AT TIME ZONE period.time_zone)::date);
 IF as_of_on<period.starts_on THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLOSE_TAX_FUTURE_PERIOD_REQUIRED';END IF;
 -- Classifications are frozen on their original issued/realized source. Later
 -- unused profile versions do not retroactively replace those decisions.
 WITH invoice_uses AS MATERIALIZED(
  SELECT item.id,item.tax_profile_id AS profile_id,i.issued_on AS used_on,'invoice'::text AS kind,
   (p.applicability<>'service' OR p.service_id IS DISTINCT FROM v.service_id OR p.effective_from>i.issued_on) AS scope_issue,
   (p.treatment='exempt' AND (ex.id IS NULL OR ex.customer_id<>i.customer_id OR ex.draft_id<>i.draft_id OR ex.draft_revision<>i.draft_revision OR ex.outcome_id<>item.outcome_id OR ex.profile_id<>p.id OR ex.jurisdiction<>p.jurisdiction OR i.issued_on NOT BETWEEN ex.valid_from AND ex.valid_through)) AS exemption_issue
  FROM crest.invoice_items item JOIN crest.invoices i ON(i.business_id,i.id)=(item.business_id,item.invoice_id)
  JOIN crest.tax_profiles p ON(p.business_id,p.id)=(item.business_id,item.tax_profile_id)
  JOIN crest.service_versions v ON(v.business_id,v.id)=(item.business_id,item.service_version_id)
  LEFT JOIN crest.invoice_exemption_evidence ex ON(ex.business_id,ex.id)=(item.business_id,item.exemption_evidence_id)
  WHERE item.business_id=business AND i.issued_on<=as_of_on
 ),tip_uses AS MATERIALIZED(
  SELECT t.id,t.tax_profile_id AS profile_id,min(e.effective_on) AS used_on,'tip'::text AS kind,
   bool_or(p.applicability<>'tip' OR p.service_id IS NOT NULL OR p.jurisdiction<>t.jurisdiction OR p.effective_from>e.effective_on) AS scope_issue,
   p.treatment='exempt' AS exemption_issue
  FROM crest.tip_realizations t JOIN crest.atomic_finance_groups g ON(g.business_id,g.operation_id)=(t.business_id,t.operation_id)
  JOIN crest.financial_events e ON(e.business_id,e.group_id,e.tip_realization_id)=(g.business_id,g.id,t.id)
  JOIN crest.tax_profiles p ON(p.business_id,p.id)=(t.business_id,t.tax_profile_id)
  WHERE t.business_id=business AND e.effective_on<=as_of_on GROUP BY t.id,t.tax_profile_id,p.treatment
 ),uses AS MATERIALIZED(SELECT * FROM invoice_uses UNION ALL SELECT * FROM tip_uses),grouped AS(
  SELECT profile_id,min(used_on) AS first_use,max(used_on) AS last_use,count(*) FILTER(WHERE kind='invoice') AS invoice_count,count(*) FILTER(WHERE kind='tip') AS tip_count,count(*) FILTER(WHERE scope_issue) AS scope_issues,count(*) FILTER(WHERE exemption_issue) AS exemption_issues FROM uses GROUP BY profile_id
 ) SELECT coalesce(jsonb_agg(jsonb_build_object('id',p.id,'version',p.version::text,'effectiveFrom',p.effective_from,'jurisdiction',p.jurisdiction,'applicability',p.applicability,'serviceId',p.service_id,'treatment',p.treatment,'rate',p.rate::text,'synthetic',p.synthetic,'verificationEvidence',p.verification_evidence,'firstUseOn',u.first_use,'lastUseOn',u.last_use,'invoiceItemCount',u.invoice_count::text,'tipCount',u.tip_count::text,'scopeIssueCount',u.scope_issues::text,'exemptionIssueCount',u.exemption_issues::text) ORDER BY p.id),'[]'::jsonb),(SELECT count(*) FROM invoice_uses),(SELECT count(*) FROM tip_uses) INTO profiles,invoice_count,tip_count FROM grouped u JOIN crest.tax_profiles p ON(p.business_id,p.id)=(business,u.profile_id);
 IF invoice_count<>(SELECT count(*) FROM crest.invoice_items item JOIN crest.invoices i ON(i.business_id,i.id)=(item.business_id,item.invoice_id) WHERE item.business_id=business AND i.issued_on<=as_of_on) OR EXISTS(SELECT FROM crest.tip_realizations t WHERE t.business_id=business AND NOT EXISTS(SELECT FROM crest.atomic_finance_groups g JOIN crest.financial_events e ON(e.business_id,e.group_id,e.tip_realization_id)=(g.business_id,g.id,t.id) WHERE(g.business_id,g.operation_id)=(t.business_id,t.operation_id))) OR tip_count<>(SELECT count(DISTINCT t.id) FROM crest.tip_realizations t JOIN crest.atomic_finance_groups g ON(g.business_id,g.operation_id)=(t.business_id,t.operation_id) JOIN crest.financial_events e ON(e.business_id,e.group_id,e.tip_realization_id)=(g.business_id,g.id,t.id) WHERE t.business_id=business AND e.effective_on<=as_of_on) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLOSE_TAX_SOURCE_REFERENCE_REQUIRED';END IF;
 IF EXISTS(SELECT FROM crest.supplier_payables s WHERE s.business_id=business AND s.opening_cutover_id IS NULL AND s.review->>'incurredOn' IS NULL) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLOSE_TAX_COST_DATE_REQUIRED';END IF;
 -- Opening debts retain the cutover's original source evidence; they are not
 -- new expense purchases and do not contribute purchase-tax cents a second time.
 IF EXISTS(SELECT FROM crest.supplier_payables s WHERE s.business_id=business AND s.opening_cutover_id IS NOT NULL AND NOT EXISTS(SELECT FROM crest.opening_posted_components c JOIN crest.opening_cutovers o ON(o.business_id,o.id)=(c.business_id,c.cutover_id) WHERE(c.business_id,c.supplier_payable_id,c.cutover_id,c.source_item_id,c.source_kind)=(s.business_id,s.id,s.opening_cutover_id,s.opening_bill_id,'supplier_payable'))) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLOSE_TAX_OPENING_SOURCE_REQUIRED';END IF;
 WITH records AS MATERIALIZED(
  SELECT e.id,'expense'::text AS kind,e.incurred_on AS on_date,e.purchase_tax_cents::numeric AS tax,
   ((e.purchase_tax_treatment='none' AND e.purchase_tax_cents=0 OR e.purchase_tax_treatment='verified_nonrecoverable' AND e.purchase_tax_cents>0) AND e.purchase_tax_cents<=e.gross_cents AND length(btrim(e.review_reason))>0) AS reviewed
  FROM crest.posted_expenses e WHERE e.business_id=business AND e.incurred_on<=as_of_on
  UNION ALL
  SELECT s.id,'supplier_bill', (s.review->>'incurredOn')::date,(s.review->>'includedPurchaseTaxCents')::numeric,
   coalesce((s.review->>'purchaseTaxTreatment'='none' AND (s.review->>'includedPurchaseTaxCents')::numeric=0 OR s.review->>'purchaseTaxTreatment'='verified_nonrecoverable' AND (s.review->>'includedPurchaseTaxCents')::numeric>0) AND (s.review->>'includedPurchaseTaxCents')::numeric<=s.gross_cents AND length(btrim(s.review->>'reviewReason'))>0,false)
  FROM crest.supplier_payables s WHERE s.business_id=business AND s.opening_cutover_id IS NULL AND (s.review->>'incurredOn')::date<=as_of_on
  UNION ALL
  SELECT s.id,'opening_payable',o.cutover_on,0::numeric,
   coalesce(c.basis#>>'{source,taxState}'='source_recorded' AND jsonb_typeof(c.basis#>'{source,taxEvidence}')='object',false)
  FROM crest.supplier_payables s JOIN crest.opening_posted_components c ON(c.business_id,c.supplier_payable_id,c.cutover_id,c.source_item_id,c.source_kind)=(s.business_id,s.id,s.opening_cutover_id,s.opening_bill_id,'supplier_payable')
  JOIN crest.opening_cutovers o ON(o.business_id,o.id)=(c.business_id,c.cutover_id)
  WHERE s.business_id=business AND o.cutover_on<=as_of_on
 ) SELECT jsonb_build_object('postedExpenseCount',count(*) FILTER(WHERE kind='expense')::text,'supplierBillCount',count(*) FILTER(WHERE kind='supplier_bill')::text,'openingPayableCount',count(*) FILTER(WHERE kind='opening_payable')::text,'reviewedCostCount',count(*) FILTER(WHERE reviewed)::text,'purchaseTaxCents',coalesce(sum(tax),0)::text,'issues',coalesce(jsonb_agg(jsonb_build_object('sourceId',id,'sourceKind',kind,'effectiveOn',on_date,'code',CASE WHEN kind='opening_payable' THEN 'opening_tax_evidence_required' ELSE 'purchase_tax_review_required' END) ORDER BY id) FILTER(WHERE NOT reviewed),'[]'::jsonb)) INTO costs FROM records;
 IF jsonb_array_length(profiles)>1000 OR jsonb_array_length(costs->'issues')>1000 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='CLOSE_TAX_SOURCE_CAPACITY_REQUIRED';END IF;
 body:=jsonb_build_object('profile','crest.period-close-tax-classifications.v1','businessId',business,'periodId',period.id,'periodGeneration',generation::text,'periodState',CASE WHEN generation%2=1 THEN 'locked' ELSE 'open' END,'startsOn',period.starts_on,'throughOn',period.through_on,'timeZone',period.time_zone,'asOfOn',as_of_on,'profiles',profiles,'invoiceItemCount',invoice_count::text,'tipCount',tip_count::text,'costs',costs,'postedClassificationReferencesRead',true,'missingTaxSourcesVerified',false,'sourceCompletenessVerified',false,'completeExceptionInventory',false,'lockAuthorized',false,'lockPerformed',false);
 IF octet_length(body::text)>2097152 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='CLOSE_TAX_SOURCE_CAPACITY_REQUIRED';END IF;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 RETURN body||jsonb_build_object('sourceSha256',encode(sha256(convert_to(body::text,'UTF8')),'hex'));
END $inventory$;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_period_close_tax_classifications(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;

-- Next exact component: owner_external_evidence_order167
-- Held167: prospective business-global evidence order; legacy rows stay unordered.
RESET ROLE;
DO $base$ BEGIN
 IF current_setting('is_superuser')<>'on' THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='EVIDENCE_ORDER_MIGRATION_AUTHORITY_REQUIRED';END IF;
 IF (SELECT count(*) FROM supabase_migrations.schema_migrations)<>166 OR NOT EXISTS(SELECT FROM supabase_migrations.schema_migrations WHERE version='20270526185000' AND name='owner_custody_interval_history') THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='EVIDENCE_ORDER_BASE_REQUIRED'; END IF;
 IF EXISTS(SELECT FROM pg_catalog.pg_class WHERE oid='crest.owner_external_evidence_revisions'::regclass AND (relowner<>'crest_schema_owner'::regrole OR NOT relrowsecurity OR NOT relforcerowsecurity)) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='EVIDENCE_ORDER_SOURCE_REQUIRED'; END IF;
END $base$;
-- Block inserts during the baseline/trigger cutover. Do not also take finance
-- row locks here: an old writer may already hold one while awaiting this table.
LOCK TABLE crest.owner_external_evidence_revisions IN SHARE ROW EXCLUSIVE MODE;
SET LOCAL ROLE crest_schema_owner;
CREATE TABLE crest.owner_external_evidence_order_heads(
 business_id uuid PRIMARY KEY REFERENCES crest.businesses(id),
 baseline_id uuid NOT NULL UNIQUE,
 baseline_count bigint NOT NULL CHECK(baseline_count>=0),
 baseline_sha256 text NOT NULL CHECK(baseline_sha256~'^[a-f0-9]{64}$'),
 last_ordinal bigint NOT NULL CHECK(last_ordinal>=0),
 last_sha256 text NOT NULL CHECK(last_sha256~'^[a-f0-9]{64}$'),
 CHECK(last_ordinal<>0 OR last_sha256=baseline_sha256)
);
CREATE TABLE crest.owner_external_evidence_order_entries(
 business_id uuid NOT NULL REFERENCES crest.owner_external_evidence_order_heads(business_id),
 revision_id uuid NOT NULL,
 ordinal bigint,
 previous_sha256 text,
 revision_sha256 text NOT NULL CHECK(revision_sha256~'^[a-f0-9]{64}$'),
 entry_sha256 text,
 PRIMARY KEY(business_id,revision_id),UNIQUE(business_id,ordinal),
 FOREIGN KEY(business_id,revision_id) REFERENCES crest.owner_external_evidence_revisions(business_id,id),
 CHECK(ordinal IS NULL AND previous_sha256 IS NULL AND entry_sha256 IS NULL OR ordinal IS NOT NULL AND ordinal>0 AND previous_sha256 IS NOT NULL AND entry_sha256 IS NOT NULL AND previous_sha256~'^[a-f0-9]{64}$' AND entry_sha256~'^[a-f0-9]{64}$')
);
CREATE FUNCTION crest_private.owner_external_order_revision_hash(r crest.owner_external_evidence_revisions) RETURNS text
LANGUAGE sql IMMUTABLE SET search_path=pg_catalog,pg_temp AS $hash$
 SELECT encode(sha256(convert_to(jsonb_build_array(r.business_id,r.id,r.envelope_id,r.sequence::text,r.previous_revision_id,r.channel_version_id,r.operation_id,r.created_by,r.content)::text,'UTF8')),'hex')
$hash$;
REVOKE ALL ON FUNCTION crest_private.owner_external_order_revision_hash(crest.owner_external_evidence_revisions) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.owner_external_order_revision_hash(crest.owner_external_evidence_revisions) TO crest_finance_account_owner;
-- UUID sorting supplies deterministic baseline hashing, NEVER historical order.
-- The reviewed migration administrator must see every forced-RLS source row.
RESET ROLE;
DO $baseline$ DECLARE b record;r record;token uuid;digest text;BEGIN
 FOR b IN SELECT id FROM crest.businesses ORDER BY id LOOP
  token:=gen_random_uuid();digest:=encode(sha256(convert_to(jsonb_build_array('crest.owner-evidence-baseline.v1',b.id,token)::text,'UTF8')),'hex');
  INSERT INTO crest.owner_external_evidence_order_heads VALUES(b.id,token,0,digest,0,digest);
 END LOOP;
 FOR r IN SELECT e.*,crest_private.owner_external_order_revision_hash(e) AS source_hash FROM crest.owner_external_evidence_revisions e ORDER BY e.business_id,e.id LOOP
  INSERT INTO crest.owner_external_evidence_order_entries(business_id,revision_id,revision_sha256) VALUES(r.business_id,r.id,r.source_hash);
  UPDATE crest.owner_external_evidence_order_heads SET baseline_count=baseline_count+1,
   baseline_sha256=encode(sha256(convert_to(jsonb_build_array(baseline_sha256,r.id,r.source_hash)::text,'UTF8')),'hex'),
   last_sha256=encode(sha256(convert_to(jsonb_build_array(baseline_sha256,r.id,r.source_hash)::text,'UTF8')),'hex') WHERE business_id=r.business_id;
 END LOOP;
END $baseline$;
SET LOCAL ROLE crest_schema_owner;
ALTER TABLE crest.owner_external_evidence_order_heads ENABLE ROW LEVEL SECURITY;
ALTER TABLE crest.owner_external_evidence_order_heads FORCE ROW LEVEL SECURITY;
ALTER TABLE crest.owner_external_evidence_order_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE crest.owner_external_evidence_order_entries FORCE ROW LEVEL SECURITY;
GRANT SELECT,INSERT ON crest.owner_external_evidence_order_heads,crest.owner_external_evidence_order_entries TO crest_finance_account_owner;
GRANT UPDATE(last_ordinal,last_sha256) ON crest.owner_external_evidence_order_heads TO crest_finance_account_owner;

CREATE POLICY evidence_order_head_read ON crest.owner_external_evidence_order_heads FOR SELECT TO crest_finance_account_owner USING(business_id=nullif(current_setting('crest.business_id',true),'')::uuid);
CREATE POLICY evidence_order_entry_read ON crest.owner_external_evidence_order_entries FOR SELECT TO crest_finance_account_owner USING(business_id=nullif(current_setting('crest.business_id',true),'')::uuid);
CREATE POLICY evidence_order_head_insert ON crest.owner_external_evidence_order_heads FOR INSERT TO crest_finance_account_owner WITH CHECK(business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND baseline_count=0 AND last_ordinal=0);
CREATE POLICY evidence_order_entry_insert ON crest.owner_external_evidence_order_entries FOR INSERT TO crest_finance_account_owner WITH CHECK(business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND ordinal IS NOT NULL);
CREATE POLICY evidence_order_head_advance ON crest.owner_external_evidence_order_heads FOR UPDATE TO crest_finance_account_owner USING(business_id=nullif(current_setting('crest.business_id',true),'')::uuid) WITH CHECK(business_id=nullif(current_setting('crest.business_id',true),'')::uuid);
CREATE TRIGGER evidence_order_entries_retained BEFORE UPDATE OR DELETE OR TRUNCATE ON crest.owner_external_evidence_order_entries FOR EACH STATEMENT EXECUTE FUNCTION crest_private.reject_command_history_removal();
CREATE TRIGGER evidence_order_heads_retained BEFORE DELETE OR TRUNCATE ON crest.owner_external_evidence_order_heads FOR EACH STATEMENT EXECUTE FUNCTION crest_private.reject_command_history_removal();
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_private.guard_owner_external_order_head() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $guard$
BEGIN
 IF (NEW.business_id,NEW.baseline_id,NEW.baseline_count,NEW.baseline_sha256) IS DISTINCT FROM(OLD.business_id,OLD.baseline_id,OLD.baseline_count,OLD.baseline_sha256)
 OR NEW.last_ordinal<>OLD.last_ordinal+1 OR NOT EXISTS(SELECT FROM crest.owner_external_evidence_order_entries e WHERE e.business_id=NEW.business_id AND e.ordinal=NEW.last_ordinal AND e.previous_sha256=OLD.last_sha256 AND e.entry_sha256=NEW.last_sha256) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='EVIDENCE_ORDER_ADVANCE_REQUIRED';END IF;
 RETURN NEW;
END $guard$;
CREATE FUNCTION crest_private.record_owner_external_evidence_order() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $record$
DECLARE h crest.owner_external_evidence_order_heads;token uuid;seed text;source_hash text;entry_hash text;next_ordinal bigint;
BEGIN
 IF TG_OP<>'INSERT' OR NEW.business_id::text IS DISTINCT FROM current_setting('crest.business_id',true) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='EVIDENCE_ORDER_SCOPE_REQUIRED';END IF;
 PERFORM id FROM crest_private.finance_controls WHERE business_id=NEW.business_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='EVIDENCE_ORDER_FINANCE_REQUIRED';END IF;
 SELECT * INTO h FROM crest.owner_external_evidence_order_heads WHERE business_id=NEW.business_id FOR UPDATE;
 IF NOT FOUND THEN
  IF EXISTS(SELECT FROM crest.owner_external_evidence_revisions WHERE business_id=NEW.business_id AND id<>NEW.id) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='EVIDENCE_ORDER_BASELINE_REQUIRED';END IF;
  token:=gen_random_uuid();seed:=encode(sha256(convert_to(jsonb_build_array('crest.owner-evidence-baseline.v1',NEW.business_id,token)::text,'UTF8')),'hex');
  INSERT INTO crest.owner_external_evidence_order_heads VALUES(NEW.business_id,token,0,seed,0,seed) RETURNING * INTO h;
 END IF;
 next_ordinal:=h.last_ordinal+1;source_hash:=crest_private.owner_external_order_revision_hash(NEW);
 entry_hash:=encode(sha256(convert_to(jsonb_build_array('crest.owner-evidence-order.v1',NEW.business_id,next_ordinal::text,NEW.id,h.last_sha256,source_hash)::text,'UTF8')),'hex');
 INSERT INTO crest.owner_external_evidence_order_entries VALUES(NEW.business_id,NEW.id,next_ordinal,h.last_sha256,source_hash,entry_hash);
 UPDATE crest.owner_external_evidence_order_heads SET last_ordinal=next_ordinal,last_sha256=entry_hash WHERE business_id=NEW.business_id;
 RETURN NEW;
END $record$;
REVOKE ALL ON FUNCTION crest_private.guard_owner_external_order_head(),crest_private.record_owner_external_evidence_order() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.guard_owner_external_order_head(),crest_private.record_owner_external_evidence_order() TO crest_schema_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_account_owner;
SET LOCAL ROLE crest_schema_owner;
CREATE TRIGGER evidence_order_head_guard BEFORE UPDATE ON crest.owner_external_evidence_order_heads FOR EACH ROW EXECUTE FUNCTION crest_private.guard_owner_external_order_head();
CREATE TRIGGER evidence_order_revision_record AFTER INSERT ON crest.owner_external_evidence_revisions FOR EACH ROW EXECUTE FUNCTION crest_private.record_owner_external_evidence_order();
RESET ROLE;

-- Scoped, snapshot-bound export. Normal dictionary v21 stays unchanged.
SET LOCAL ROLE crest_schema_owner;
CREATE FUNCTION crest_private.business_source_dictionary_evidence_order167() RETURNS TABLE(source_name text,fields text[],business_column text) LANGUAGE sql STABLE SET search_path=pg_catalog,pg_temp AS $dictionary$
 SELECT 'crest.owner_external_evidence_order_heads',ARRAY['business_id','baseline_id','baseline_count','baseline_sha256','last_ordinal','last_sha256']::text[],'business_id'::text
 UNION ALL SELECT 'crest.owner_external_evidence_order_entries',ARRAY['business_id','revision_id','ordinal','previous_sha256','revision_sha256','entry_sha256']::text[],'business_id'::text;
$dictionary$;
REVOKE ALL ON FUNCTION crest_private.business_source_dictionary_evidence_order167() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.business_source_dictionary_evidence_order167() TO crest_business_source_owner;
GRANT SELECT ON crest.owner_external_evidence_order_heads,crest.owner_external_evidence_order_entries TO crest_business_source_owner;
CREATE POLICY evidence_order_head_export ON crest.owner_external_evidence_order_heads FOR SELECT TO crest_business_source_owner USING(business_id=nullif(current_setting('crest.business_source_business',true),'')::uuid);
CREATE POLICY evidence_order_entry_export ON crest.owner_external_evidence_order_entries FOR SELECT TO crest_business_source_owner USING(business_id=nullif(current_setting('crest.business_source_business',true),'')::uuid);
RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands TO crest_business_source_owner;
SET LOCAL ROLE crest_schema_owner;
CREATE FUNCTION crest_commands.business_source_page_evidence_order167(requested_business uuid,requested_source text,expected_snapshot text,after_key text[],page_size integer)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER
SET search_path=pg_catalog,pg_temp SET row_security=on SET timezone='UTC' SET datestyle='ISO, YMD' SET bytea_output='hex' SET extra_float_digits=3 AS $source$
DECLARE d record; source_oid oid; pk text[]; projection text; key_sql text; keys jsonb; data jsonb; snapshot_value text; token text; next_cursor jsonb; types jsonb;
BEGIN
 IF current_setting('transaction_isolation')<>'repeatable read' OR current_setting('transaction_read_only')<>'on'
 THEN RAISE EXCEPTION USING ERRCODE='25001',MESSAGE='BUSINESS_SOURCE_SNAPSHOT_REQUIRED'; END IF;
 IF page_size IS NULL OR page_size<1 OR page_size>100 OR requested_business IS NULL
  OR (after_key IS NOT NULL AND (expected_snapshot IS NULL OR cardinality(after_key)<1 OR cardinality(after_key)>16 OR array_position(after_key,NULL) IS NOT NULL))
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='BUSINESS_SOURCE_REQUEST_REQUIRED'; END IF;
 SELECT * INTO d FROM crest_private.business_source_dictionary_evidence_order167() WHERE source_name=requested_source;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='BUSINESS_SOURCE_REQUEST_REQUIRED'; END IF;
 PERFORM crest_commands.business_configuration_export_context(requested_business);
 PERFORM set_config('crest.business_source_business',requested_business::text,true);
 snapshot_value:=pg_current_snapshot()::text;
 IF octet_length(snapshot_value)>16384 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='BUSINESS_SOURCE_LIMIT'; END IF;
 token:=encode(sha256(convert_to(jsonb_build_array('crest.business.rows/owner-evidence-order-sources-v1',requested_business,pg_backend_pid(),transaction_timestamp(),snapshot_value)::text,'UTF8')),'hex');
 IF expected_snapshot IS NOT NULL AND expected_snapshot<>token THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='BUSINESS_SOURCE_SNAPSHOT_CHANGED'; END IF;
 source_oid:=to_regclass(d.source_name);
 IF (d.fields IS DISTINCT FROM(SELECT array_agg(a.attname::text ORDER BY a.attnum) FROM pg_attribute a WHERE a.attrelid=source_oid AND a.attnum>0 AND NOT a.attisdropped)
 OR NOT EXISTS(SELECT FROM pg_class WHERE oid=source_oid AND relkind='r' AND relowner='crest_schema_owner'::regrole AND relrowsecurity AND relforcerowsecurity))
 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_EXTERNAL_EVIDENCE_SOURCE_SCHEMA_REQUIRED';END IF;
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
ALTER FUNCTION crest_commands.business_source_page_evidence_order167(uuid,text,text,text[],integer) OWNER TO crest_business_source_owner;
REVOKE ALL ON FUNCTION crest_commands.business_source_page_evidence_order167(uuid,text,text,text[],integer) FROM PUBLIC;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_business_source_owner;
GRANT EXECUTE ON FUNCTION crest_commands.business_source_page_evidence_order167(uuid,text,text,text[],integer) TO crest_export;

-- Next exact component: custody_review_evidence_order167
-- Held167: immutable prospective order bindings alongside original review snapshots.
-- Legacy rows stay NULL; no old receipt or source snapshot is rewritten.
RESET ROLE;
DO $base$ BEGIN
 IF (SELECT count(*) FROM supabase_migrations.schema_migrations)<>166 OR to_regclass('crest.owner_external_evidence_order_heads') IS NULL OR to_regclass('crest.owner_custody_initial_reviews') IS NULL THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CUSTODY_ORDER_BINDING_BASE_REQUIRED';END IF;
END $base$;
SET LOCAL ROLE crest_schema_owner;
ALTER TABLE crest.owner_custody_interval_reviews ADD COLUMN evidence_order_binding jsonb;
ALTER TABLE crest.owner_custody_initial_reviews ADD COLUMN evidence_order_binding jsonb;
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private,crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_private.custody_evidence_order_head(business uuid) RETURNS crest.owner_external_evidence_order_heads
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $head$
DECLARE h crest.owner_external_evidence_order_heads;token uuid;seed text;
BEGIN
 IF business::text IS DISTINCT FROM current_setting('crest.business_id',true) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='CUSTODY_ORDER_SCOPE_REQUIRED';END IF;
 PERFORM id FROM crest_private.finance_controls WHERE business_id=business FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CUSTODY_ORDER_FINANCE_REQUIRED';END IF;
 SELECT * INTO h FROM crest.owner_external_evidence_order_heads WHERE business_id=business FOR UPDATE;
 IF NOT FOUND THEN
  IF EXISTS(SELECT FROM crest.owner_external_evidence_revisions WHERE business_id=business) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CUSTODY_ORDER_BASELINE_REQUIRED';END IF;
  token:=gen_random_uuid();seed:=encode(sha256(convert_to(jsonb_build_array('crest.owner-evidence-baseline.v1',business,token)::text,'UTF8')),'hex');
  INSERT INTO crest.owner_external_evidence_order_heads VALUES(business,token,0,seed,0,seed) RETURNING * INTO h;
 END IF;
 RETURN h;
END $head$;
CREATE FUNCTION crest_private.bind_custody_review_evidence_order() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $bind$
DECLARE h crest.owner_external_evidence_order_heads;kind text;body jsonb;
BEGIN
 IF TG_OP<>'INSERT' OR NEW.evidence_order_binding IS NOT NULL THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='CUSTODY_ORDER_CAPTURE_REQUIRED';END IF;
 kind:=CASE TG_TABLE_NAME WHEN 'owner_custody_interval_reviews' THEN 'interval' WHEN 'owner_custody_initial_reviews' THEN 'initial' ELSE NULL END;
 IF kind IS NULL THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='CUSTODY_ORDER_CAPTURE_REQUIRED';END IF;
 h:=crest_private.custody_evidence_order_head(NEW.business_id);
 -- The original source-fence trigger independently verifies the exact captured
 -- snapshot and pending operation. Both use this same exclusive finance fence.
 IF NOT EXISTS(SELECT FROM crest_private.operations o WHERE o.business_id=NEW.business_id AND o.operation_id=NEW.operation_id AND o.actor_id=NEW.created_by AND o.state='pending' AND o.command_type='finance.owner.custody_'||kind||'.record') THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='CUSTODY_ORDER_OPERATION_REQUIRED';END IF;
 body:=jsonb_build_object('profile','crest.custody-review-evidence-order.v1','businessId',NEW.business_id,'reviewKind',kind,'reviewId',NEW.id,'operationId',NEW.operation_id,'recoveryEpoch',NEW.recovery_epoch,'channelId',NEW.channel_id,'sourceInventorySha256',NEW.source_sha256,'baselineId',h.baseline_id,'ordinal',h.last_ordinal::text,'evidenceSha256',h.last_sha256);
 NEW.evidence_order_binding:=body||jsonb_build_object('bindingSha256',encode(sha256(convert_to(body::text,'UTF8')),'hex'));
 RETURN NEW;
END $bind$;
CREATE FUNCTION crest_commands.read_fictional_ordered_custody_review(
 credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,kind text,review uuid
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $read$
DECLARE binding jsonb;original jsonb;
BEGIN
 IF kind IS NULL OR kind NOT IN('interval','initial') OR review IS NULL THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_ORDER_READ_REQUIRED';END IF;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);PERFORM set_config('crest.business_id',business::text,true);
 PERFORM id FROM crest_private.finance_controls WHERE business_id=business FOR SHARE;
 IF kind='interval' THEN
  SELECT evidence_order_binding INTO binding FROM crest.owner_custody_interval_reviews WHERE business_id=business AND id=review;
  IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='CUSTODY_ORDER_SCOPE_REQUIRED';END IF;
  original:=crest_private.custody_interval_review_receipt(business,review);
 ELSE
  SELECT evidence_order_binding INTO binding FROM crest.owner_custody_initial_reviews WHERE business_id=business AND id=review;
  IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='CUSTODY_ORDER_SCOPE_REQUIRED';END IF;
  original:=crest_private.custody_initial_review_receipt(business,review);
 END IF;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 RETURN jsonb_build_object('profile','crest.ordered-custody-review.v1','businessId',business,'reviewKind',kind,'original',jsonb_build_object('state','committed','receipt',original),'evidenceOrderBinding',binding,'sourceCompletenessVerified',false,'closeAuthorized',false);
END $read$;
REVOKE ALL ON FUNCTION crest_private.custody_evidence_order_head(uuid),crest_private.bind_custody_review_evidence_order(),crest_commands.read_fictional_ordered_custody_review(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,text,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.bind_custody_review_evidence_order() TO crest_schema_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private,crest_commands FROM crest_finance_account_owner;
SET LOCAL ROLE crest_schema_owner;
CREATE TRIGGER zz_custody_interval_order_binding BEFORE INSERT ON crest.owner_custody_interval_reviews FOR EACH ROW EXECUTE FUNCTION crest_private.bind_custody_review_evidence_order();
CREATE TRIGGER zz_custody_initial_order_binding BEFORE INSERT ON crest.owner_custody_initial_reviews FOR EACH ROW EXECUTE FUNCTION crest_private.bind_custody_review_evidence_order();
RESET ROLE;

SET LOCAL ROLE crest_schema_owner;
CREATE FUNCTION crest_private.business_source_dictionary_ordered_custody167() RETURNS TABLE(source_name text,fields text[],business_column text) LANGUAGE sql STABLE SET search_path=pg_catalog,pg_temp AS $dictionary$
 SELECT * FROM crest_private.business_source_dictionary_v21() WHERE source_name<>'crest.owner_custody_interval_reviews'
 UNION ALL SELECT 'crest.owner_custody_interval_reviews',ARRAY['id','business_id','sequence','channel_id','owner_actor_id','account_id','from_exclusive_on','through_on','prior_review_id','predecessor_review_id','body','source_snapshot','source_sha256','operation_id','recovery_epoch','created_by','created_at','evidence_order_binding']::text[],'business_id'::text
 UNION ALL SELECT 'crest.owner_custody_initial_reviews',ARRAY['id','business_id','sequence','channel_id','owner_actor_id','account_id','cutover_id','cutover_on','through_on','prior_review_id','body','source_snapshot','source_sha256','operation_id','recovery_epoch','created_by','created_at','evidence_order_binding']::text[],'business_id'::text
 UNION ALL SELECT * FROM crest_private.business_source_dictionary_evidence_order167();
$dictionary$;
REVOKE ALL ON FUNCTION crest_private.business_source_dictionary_ordered_custody167() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.business_source_dictionary_ordered_custody167() TO crest_business_source_owner;
GRANT SELECT(evidence_order_binding) ON crest.owner_custody_interval_reviews TO crest_business_source_owner;
GRANT SELECT ON crest.owner_custody_initial_reviews TO crest_business_source_owner;
CREATE POLICY ordered_initial_business_source_scope ON crest.owner_custody_initial_reviews FOR SELECT TO crest_business_source_owner USING(business_id=nullif(current_setting('crest.business_source_business',true),'')::uuid);
RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands TO crest_business_source_owner;
SET LOCAL ROLE crest_schema_owner;
CREATE FUNCTION crest_commands.business_source_page_ordered_custody167(requested_business uuid,requested_source text,expected_snapshot text,after_key text[],page_size integer)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER
SET search_path=pg_catalog,pg_temp SET row_security=on SET timezone='UTC' SET datestyle='ISO, YMD' SET bytea_output='hex' SET extra_float_digits=3 AS $source$
DECLARE d record; source_oid oid; pk text[]; projection text; key_sql text; keys jsonb; data jsonb; snapshot_value text; token text; next_cursor jsonb; types jsonb;
BEGIN
 IF current_setting('transaction_isolation')<>'repeatable read' OR current_setting('transaction_read_only')<>'on'
 THEN RAISE EXCEPTION USING ERRCODE='25001',MESSAGE='BUSINESS_SOURCE_SNAPSHOT_REQUIRED'; END IF;
 IF page_size IS NULL OR page_size<1 OR page_size>100 OR requested_business IS NULL
  OR (after_key IS NOT NULL AND (expected_snapshot IS NULL OR cardinality(after_key)<1 OR cardinality(after_key)>16 OR array_position(after_key,NULL) IS NOT NULL))
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='BUSINESS_SOURCE_REQUEST_REQUIRED'; END IF;
 SELECT * INTO d FROM crest_private.business_source_dictionary_ordered_custody167() WHERE source_name=requested_source;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='BUSINESS_SOURCE_REQUEST_REQUIRED'; END IF;
 PERFORM crest_commands.business_configuration_export_context(requested_business);
 PERFORM set_config('crest.business_source_business',requested_business::text,true);
 snapshot_value:=pg_current_snapshot()::text;
 IF octet_length(snapshot_value)>16384 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='BUSINESS_SOURCE_LIMIT'; END IF;
 token:=encode(sha256(convert_to(jsonb_build_array('crest.business.rows/ordered-custody-sources-v1',requested_business,pg_backend_pid(),transaction_timestamp(),snapshot_value)::text,'UTF8')),'hex');
 IF expected_snapshot IS NOT NULL AND expected_snapshot<>token THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='BUSINESS_SOURCE_SNAPSHOT_CHANGED'; END IF;
 source_oid:=to_regclass(d.source_name);
 IF d.source_name=ANY(ARRAY['crest.owner_external_evidence_order_heads','crest.owner_external_evidence_order_entries','crest.owner_custody_initial_reviews','crest.owner_custody_interval_reviews','crest.owner_funding_splits','crest.owner_external_alias_actions','crest.owner_external_match_actions','crest.owner_external_envelopes','crest.owner_external_evidence_revisions','crest.owner_actual_capital_returns','crest.owner_contribution_movements','crest.owner_funding_corrections','crest.owner_funding_correction_consumptions','crest.owner_contribution_lots','crest.owner_obligations','crest.financial_events','crest.owner_custody_range_movements','crest.owner_capital_return_reversals','crest.journal_lines']) AND (d.fields IS DISTINCT FROM(SELECT array_agg(a.attname::text ORDER BY a.attnum) FROM pg_attribute a WHERE a.attrelid=source_oid AND a.attnum>0 AND NOT a.attisdropped)
 OR NOT EXISTS(SELECT FROM pg_class WHERE oid=source_oid AND relkind='r' AND relowner='crest_schema_owner'::regrole AND relrowsecurity AND relforcerowsecurity))
 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_EXTERNAL_MATCH_SOURCE_SCHEMA_REQUIRED';END IF;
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
ALTER FUNCTION crest_commands.business_source_page_ordered_custody167(uuid,text,text,text[],integer) OWNER TO crest_business_source_owner;
REVOKE ALL ON FUNCTION crest_commands.business_source_page_ordered_custody167(uuid,text,text,text[],integer) FROM PUBLIC;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_business_source_owner;
GRANT EXECUTE ON FUNCTION crest_commands.business_source_page_ordered_custody167(uuid,text,text,text[],integer) TO crest_export;

-- Next exact component: period_close_ordered_custody167
-- Held167: prospective review evidence membership in the month-end inventory.
RESET ROLE;
DO $base$ BEGIN
 IF (SELECT count(*) FROM supabase_migrations.schema_migrations)<>166 OR to_regprocedure('crest_commands.read_fictional_period_close_custody_reviews(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint)') IS NULL OR to_regclass('crest.owner_external_evidence_order_heads') IS NULL THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLOSE_ORDERED_CUSTODY_BASE_REQUIRED';END IF;
END $base$;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.read_fictional_period_close_custody_reviews_v2(credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,requested_period uuid,expected_generation bigint) RETURNS jsonb
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on SET timezone='UTC' SET datestyle='ISO, YMD' AS $inventory$
DECLARE prior jsonb;body jsonb;row jsonb;binding jsonb;original jsonb;heads jsonb;actual jsonb;reviews jsonb:='[]';h crest.owner_external_evidence_order_heads;point text;
BEGIN
 -- The original inventory performs identity, period/generation and capacity
 -- checks and retains the exclusive finance fence for this complete read.
 prior:=crest_commands.read_fictional_period_close_custody_reviews($1,$2,$3,$4,$5,$6,$7,$8,$9,$10);
 FOR row IN SELECT value FROM jsonb_array_elements(prior->'reviews') LOOP
  IF row->>'family'='initial' THEN SELECT evidence_order_binding INTO binding FROM crest.owner_custody_initial_reviews WHERE business_id=business AND id=(row->'receipt'->>'reviewId')::uuid;
  ELSE SELECT evidence_order_binding INTO binding FROM crest.owner_custody_interval_reviews WHERE business_id=business AND id=(row->'receipt'->>'reviewId')::uuid;END IF;
  IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLOSE_ORDERED_CUSTODY_SOURCE_REQUIRED';END IF;
  heads:=NULL;
  IF binding IS NOT NULL THEN
   SELECT * INTO STRICT h FROM crest.owner_external_evidence_order_heads WHERE business_id=business;
   IF binding->>'ordinal'='0' THEN point:=h.baseline_sha256;ELSE SELECT entry_sha256 INTO point FROM crest.owner_external_evidence_order_entries WHERE business_id=business AND ordinal=(binding->>'ordinal')::bigint;END IF;
   IF binding->>'baselineId' IS DISTINCT FROM h.baseline_id::text OR point IS NULL OR binding->>'evidenceSha256' IS DISTINCT FROM point
    OR binding->>'bindingSha256' IS DISTINCT FROM encode(sha256(convert_to((binding-'bindingSha256')::text,'UTF8')),'hex')
    OR (binding->>'businessId',binding->>'reviewKind',binding->>'reviewId',binding->>'operationId',binding->>'recoveryEpoch',binding->>'channelId',binding->>'sourceInventorySha256') IS DISTINCT FROM(business::text,row->>'family',row->'receipt'->>'reviewId',row->'receipt'->>'operationId',row->'receipt'->>'recoveryEpoch',row->'receipt'->'body'->'interval'->>'channelId',row->'receipt'->'sourceSnapshot'->>'sourceInventorySha256') THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLOSE_ORDERED_CUSTODY_BINDING_REQUIRED';END IF;
   SELECT coalesce(jsonb_agg(jsonb_build_object('envelopeId',r.envelope_id,'revisionId',r.id) ORDER BY r.envelope_id),'[]'::jsonb) INTO heads FROM(
    SELECT DISTINCT ON(r.envelope_id) r.envelope_id,r.id FROM crest.owner_external_evidence_order_entries e
    JOIN crest.owner_external_evidence_revisions r ON(r.business_id,r.id)=(e.business_id,e.revision_id)
    JOIN crest.owner_external_envelopes root ON(root.business_id,root.id)=(r.business_id,r.envelope_id)
    WHERE e.business_id=business AND root.channel_id=(binding->>'channelId')::uuid AND(e.ordinal IS NULL OR e.ordinal<=(binding->>'ordinal')::bigint)
    ORDER BY r.envelope_id,r.sequence DESC
   )r;
   original:=CASE WHEN row->>'family'='initial' THEN row->'receipt'->'sourceSnapshot'->'intervalSource' ELSE row->'receipt'->'sourceSnapshot' END;
   SELECT coalesce(jsonb_agg(jsonb_build_object('envelopeId',e->>'envelopeId','revisionId',e->'snapshot'->'reference'->>'revisionId') ORDER BY e->>'envelopeId'),'[]'::jsonb) INTO actual FROM jsonb_array_elements(original->'envelopes')e;
   IF heads IS DISTINCT FROM actual THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLOSE_ORDERED_CUSTODY_MEMBERSHIP_REQUIRED';END IF;
  END IF;
  reviews:=reviews||jsonb_build_array(row||jsonb_build_object('evidenceOrder',jsonb_build_object('binding',binding,'heads',heads)));
 END LOOP;
 body:=(prior-'sourceSha256')||jsonb_build_object('profile','crest.period-close-custody-reviews.v2','legacySourceSha256',prior->>'sourceSha256','reviews',reviews);
 IF octet_length(body::text)>1048000 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='CLOSE_CUSTODY_CAPACITY_REQUIRED';END IF;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 RETURN body||jsonb_build_object('sourceSha256',encode(sha256(convert_to(body::text,'UTF8')),'hex'));
END $inventory$;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_period_close_custody_reviews_v2(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;

-- Next exact component: statement_report_context167
-- Held167 statement checks admit current validated accounting templates.
-- No report protocols, statement equations, grants or accepted migration bytes change.
RESET ROLE;
DO $upgrade$
DECLARE item record;routine regprocedure;definition text;source text;
BEGIN
 IF (SELECT count(*) FROM supabase_migrations.schema_migrations)<>166 OR NOT EXISTS(SELECT FROM supabase_migrations.schema_migrations WHERE version='20270526185000' AND name='owner_custody_interval_history') THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='STATEMENT_CURRENT_CONTEXT_BASE_REQUIRED';END IF;
 FOR item IN SELECT * FROM(VALUES
 ('crest_commands.read_fictional_statement_match_review_v2(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,date)','82a73d05244b19a46027d54546b221b700803c0641359814289c36237135792f'),
 ('crest_commands.review_fictional_opening_statement_reconciliation(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint,jsonb,jsonb)','c649046f1a33e0cc82e1e42bf3b099f2fbd332f1fd219d859e368fdfe6a73c53'),
 ('crest_private.initial_statement_plan_v2(uuid,uuid,bigint,jsonb,jsonb,text)','a2662d3d03476033dd0b5d62b1686215e1a48b7902d1f4ebd18ccc9f1919e00f'),
 ('crest_private.statement_plan_v3(uuid,uuid,bigint,uuid,jsonb,jsonb,text)','c09bc622b7666fdc9e6c5f0362ae0525f44badc1a5170bda382eeca7aac42a72'),
 ('crest_commands.read_fictional_reconciliation_workspace(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid)','9983dde41b14279cb706e20146f18647c29de5c36e21281a3082d0ba5cc63fdc')
 ) expected(signature,digest) LOOP
  routine:=item.signature::regprocedure;
  SELECT replace(prosrc,E'\r\n',E'\n'),pg_get_functiondef(oid) INTO STRICT source,definition FROM pg_proc WHERE oid=routine;
  IF encode(sha256(convert_to(source,'UTF8')),'hex')<>item.digest OR source NOT LIKE '%crest_private.fictional_opening_report_context(%' THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='STATEMENT_CURRENT_CONTEXT_SOURCE_REQUIRED';END IF;
  EXECUTE replace(definition,'crest_private.fictional_opening_report_context(','crest_private.owner_actual_return_report_context(');
 END LOOP;
END $upgrade$;

-- Next exact component: period_reopening167
-- Held167 authoritative, audited owner reopening. No normal runtime grants.
RESET ROLE;
DO $base$ BEGIN
 IF (SELECT count(*) FROM supabase_migrations.schema_migrations)<>166 OR NOT EXISTS(SELECT FROM supabase_migrations.schema_migrations WHERE version='20270526185000' AND name='owner_custody_interval_history') THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='PERIOD_REOPEN_BASE_REQUIRED';END IF;
END $base$;
SET LOCAL ROLE crest_schema_owner;
CREATE TABLE crest.accounting_period_reopenings(
 id uuid PRIMARY KEY,business_id uuid NOT NULL,period_id uuid NOT NULL,locked_generation bigint NOT NULL CHECK(locked_generation>0 AND locked_generation%2=1 AND locked_generation<9223372036854775807),
 reopened_generation bigint GENERATED ALWAYS AS(locked_generation+1) STORED,prior_lock_id uuid NOT NULL,new_lock_id uuid NOT NULL,
 prior_lock_snapshot jsonb NOT NULL,prior_lock_sha256 text NOT NULL CHECK(prior_lock_sha256~'^[a-f0-9]{64}$'),period_scope jsonb NOT NULL,reconciliation_heads jsonb NOT NULL,invalidated_reconciliations jsonb NOT NULL,draft_copies jsonb NOT NULL,
 reason text NOT NULL CHECK(char_length(reason) BETWEEN 1 AND 1000 AND reason=btrim(reason) AND reason!~'[[:cntrl:]]'),operation_id uuid NOT NULL,recovery_epoch uuid NOT NULL,created_by uuid NOT NULL,created_at timestamptz NOT NULL DEFAULT clock_timestamp() CHECK(isfinite(created_at)),
 UNIQUE(business_id,id),UNIQUE(business_id,operation_id),UNIQUE(business_id,period_id,locked_generation),
 FOREIGN KEY(business_id,period_id) REFERENCES crest.accounting_periods(business_id,id),FOREIGN KEY(business_id,prior_lock_id) REFERENCES crest.accounting_period_locks(business_id,id),FOREIGN KEY(business_id,new_lock_id) REFERENCES crest.accounting_period_locks(business_id,id),
 FOREIGN KEY(business_id,period_id,reopened_generation) REFERENCES crest.accounting_period_locks(business_id,period_id,generation),FOREIGN KEY(business_id,operation_id,created_by) REFERENCES crest_private.operations(business_id,operation_id,actor_id)
);
ALTER TABLE crest.accounting_period_reopenings ENABLE ROW LEVEL SECURITY;
ALTER TABLE crest.accounting_period_reopenings FORCE ROW LEVEL SECURITY;
GRANT SELECT ON crest.accounting_period_reopenings TO crest_finance_account_owner;
GRANT INSERT(id,business_id,period_id,locked_generation,prior_lock_id,new_lock_id,prior_lock_snapshot,prior_lock_sha256,period_scope,reconciliation_heads,invalidated_reconciliations,draft_copies,reason,operation_id,recovery_epoch,created_by) ON crest.accounting_period_reopenings TO crest_finance_account_owner;
GRANT SELECT ON crest.accounting_period_reopenings TO crest_finance_integrity_owner;
CREATE POLICY period_reopening_read ON crest.accounting_period_reopenings FOR SELECT TO crest_finance_account_owner USING(business_id=nullif(current_setting('crest.business_id',true),'')::uuid);
CREATE POLICY period_reopening_integrity ON crest.accounting_period_reopenings FOR SELECT TO crest_finance_integrity_owner USING(true);
CREATE POLICY period_reopening_append ON crest.accounting_period_reopenings FOR INSERT TO crest_finance_account_owner WITH CHECK(business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND created_by=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
CREATE TRIGGER period_reopening_retained BEFORE UPDATE OR DELETE OR TRUNCATE ON crest.accounting_period_reopenings FOR EACH STATEMENT EXECUTE FUNCTION crest_private.reject_command_history_removal();
GRANT SELECT(business_id,actor_id,role,active) ON crest.memberships TO crest_finance_account_owner;
CREATE POLICY period_reopening_owner_scope ON crest.memberships FOR SELECT TO crest_finance_account_owner USING(business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid);
GRANT INSERT(id,business_id,period_id,generation,state,evidence_ref,created_by,operation_id) ON crest.accounting_period_locks TO crest_finance_account_owner;
CREATE POLICY period_reopening_lock_append ON crest.accounting_period_locks FOR INSERT TO crest_finance_account_owner WITH CHECK(state='reopened' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND created_by=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND EXISTS(SELECT FROM crest_private.operations o WHERE o.business_id=accounting_period_locks.business_id AND o.operation_id=accounting_period_locks.operation_id AND o.actor_id=accounting_period_locks.created_by AND o.command_type='finance.period.reopen' AND o.state='pending'));
CREATE POLICY period_reopening_operation_read ON crest_private.operations FOR SELECT TO crest_finance_account_owner USING(command_type='finance.period.reopen' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
CREATE POLICY period_reopening_operation_claim ON crest_private.operations FOR INSERT TO crest_finance_account_owner WITH CHECK(command_type='finance.period.reopen' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND created_by=actor_id AND state='pending' AND schema_version=1 AND origin='manual' AND import_row_id IS NULL);
CREATE POLICY period_reopening_operation_finish ON crest_private.operations FOR UPDATE TO crest_finance_account_owner USING(command_type='finance.period.reopen' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND state='pending') WITH CHECK(command_type='finance.period.reopen' AND state='committed' AND result_schema_version=1 AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
CREATE POLICY period_reopening_operation_integrity ON crest_private.operations FOR SELECT TO crest_finance_integrity_owner USING(command_type='finance.period.reopen');
CREATE POLICY period_reopening_audit_integrity ON crest_private.audit_events FOR SELECT TO crest_finance_integrity_owner USING(entity_kind='accounting_period_reopenings');
CREATE POLICY period_reopening_audit_append ON crest_private.audit_events FOR INSERT TO crest_finance_account_owner WITH CHECK(entity_kind='accounting_period_reopenings' AND action='reopen' AND entity_version=1 AND origin='manual' AND import_row_id IS NULL AND reason IS NOT NULL AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND created_by=actor_id);
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.period_lock_original(row_lock crest.accounting_period_locks) RETURNS jsonb LANGUAGE sql STABLE SET search_path=pg_catalog,pg_temp AS $snapshot$
 SELECT jsonb_build_object('schemaVersion',1,'businessId',row_lock.business_id,'lockId',row_lock.id,'periodId',row_lock.period_id,'generation',row_lock.generation::text,'previousGeneration',row_lock.previous_generation::text,'state',row_lock.state,'evidenceRef',row_lock.evidence_ref,'actorId',row_lock.created_by,'operationId',row_lock.operation_id,'recordedAt',to_char(row_lock.created_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'))
$snapshot$;
REVOKE ALL ON FUNCTION crest_private.period_lock_original(crest.accounting_period_locks) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.period_lock_original(crest.accounting_period_locks) TO crest_finance_account_owner;
CREATE FUNCTION crest_private.period_reopening_heads(business uuid) RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $heads$
 SELECT coalesce(jsonb_agg(jsonb_build_object('accountId',r.account_id,'generation',r.generation::text) ORDER BY r.account_id),'[]'::jsonb) FROM(SELECT account_id,max(generation) AS generation FROM crest.statement_reconciliations WHERE business_id=business GROUP BY account_id) r
$heads$;
REVOKE ALL ON FUNCTION crest_private.period_reopening_heads(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.period_reopening_heads(uuid) TO crest_finance_account_owner;
CREATE FUNCTION crest_private.period_reopening_affected(business uuid,requested_period uuid,heads jsonb) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $affected$
DECLARE result jsonb;
BEGIN
 IF jsonb_typeof(heads) IS DISTINCT FROM 'array' OR jsonb_array_length(heads)>10000 OR EXISTS(SELECT FROM jsonb_array_elements(heads) x WHERE jsonb_typeof(x) IS DISTINCT FROM 'object' OR x-ARRAY['accountId','generation']<>'{}'::jsonb OR NOT x?&ARRAY['accountId','generation'] OR jsonb_typeof(x->'accountId') IS DISTINCT FROM 'string' OR jsonb_typeof(x->'generation') IS DISTINCT FROM 'string' OR x->>'accountId'!~'^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$' OR x->>'generation'!~'^[1-9][0-9]{0,18}$' OR(x->>'generation')::numeric>9223372036854775807) OR EXISTS(SELECT FROM jsonb_array_elements(heads) x GROUP BY x->>'accountId' HAVING count(*)<>1) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='PERIOD_REOPEN_HEADS_REQUIRED';END IF;
 WITH RECURSIVE eligible AS MATERIALIZED(SELECT r.* FROM crest.statement_reconciliations r JOIN jsonb_array_elements(heads) x ON(x->>'accountId')::uuid=r.account_id AND r.generation<=(x->>'generation')::bigint WHERE r.business_id=business),affected(id) AS(
  SELECT r.id FROM eligible r JOIN crest.statement_imports s ON(s.business_id,s.id)=(r.business_id,r.statement_id) JOIN crest.accounting_periods p ON p.business_id=business AND p.id=requested_period WHERE s.starts_on<=p.through_on AND s.ends_on>=p.starts_on
  UNION SELECT child.id FROM eligible child JOIN affected parent ON(child.plan->>'previousReconciliationId')::uuid=parent.id
 ) SELECT coalesce(jsonb_agg(jsonb_build_object('reconciliationId',r.id,'statementId',r.statement_id,'generation',r.generation::text,'planSha256',r.plan->>'planSha256') ORDER BY r.id),'[]'::jsonb) INTO result FROM eligible r JOIN affected a ON a.id=r.id;
 IF jsonb_array_length(result)>10000 OR octet_length(result::text)>6291456 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='PERIOD_REOPEN_DEPENDENCY_CAPACITY_REQUIRED';END IF;
 RETURN result;
END $affected$;
REVOKE ALL ON FUNCTION crest_private.period_reopening_affected(uuid,uuid,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.period_reopening_affected(uuid,uuid,jsonb) TO crest_finance_account_owner;
CREATE FUNCTION crest_private.period_reopening_receipt(business uuid,reopening uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on SET timezone='UTC' SET datestyle='ISO, YMD' AS $receipt$
DECLARE saved crest.accounting_period_reopenings;prior crest.accounting_period_locks;next_lock crest.accounting_period_locks;period crest.accounting_periods;op record;result jsonb;copy jsonb;before_draft crest.statement_match_draft_revisions;after_draft crest.statement_match_draft_revisions;child record;statements uuid[]:='{}';
BEGIN
 SELECT * INTO STRICT saved FROM crest.accounting_period_reopenings WHERE business_id=business AND id=reopening;
 SELECT * INTO STRICT prior FROM crest.accounting_period_locks WHERE business_id=business AND id=saved.prior_lock_id;
 SELECT * INTO STRICT next_lock FROM crest.accounting_period_locks WHERE business_id=business AND id=saved.new_lock_id;
 SELECT * INTO STRICT period FROM crest.accounting_periods WHERE business_id=business AND id=saved.period_id;
 IF prior.state<>'locked' OR(prior.period_id,prior.generation,next_lock.period_id,next_lock.generation,next_lock.state,next_lock.operation_id,next_lock.created_by) IS DISTINCT FROM(saved.period_id,saved.locked_generation,saved.period_id,saved.reopened_generation,'reopened'::text,saved.operation_id,saved.created_by)
 OR saved.prior_lock_snapshot IS DISTINCT FROM crest_private.period_lock_original(prior) OR saved.prior_lock_sha256<>encode(sha256(convert_to(saved.prior_lock_snapshot::text,'UTF8')),'hex')
 OR next_lock.evidence_ref IS DISTINCT FROM 'crest.period-reopening.v1:'||saved.id::text||':'||saved.prior_lock_sha256
 OR saved.period_scope IS DISTINCT FROM jsonb_build_object('startsOn',period.starts_on,'throughOn',period.through_on,'timeZone',period.time_zone)
 OR saved.invalidated_reconciliations IS DISTINCT FROM crest_private.period_reopening_affected(business,period.id,saved.reconciliation_heads)
 OR jsonb_typeof(saved.draft_copies) IS DISTINCT FROM 'array' THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='PERIOD_REOPEN_HISTORY_REQUIRED';END IF;
 FOR copy IN SELECT value FROM jsonb_array_elements(saved.draft_copies) LOOP
  IF(copy->>'statementId')::uuid=ANY(statements) OR NOT EXISTS(SELECT FROM jsonb_array_elements(saved.invalidated_reconciliations) r WHERE r->>'statementId'=copy->>'statementId') THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='PERIOD_REOPEN_DEPENDENCY_HISTORY_REQUIRED';END IF;
  statements:=array_append(statements,(copy->>'statementId')::uuid);
  SELECT * INTO STRICT before_draft FROM crest.statement_match_draft_revisions WHERE business_id=business AND statement_id=(copy->>'statementId')::uuid AND revision=(copy->>'priorRevision')::bigint;
  SELECT * INTO STRICT after_draft FROM crest.statement_match_draft_revisions WHERE business_id=business AND statement_id=(copy->>'statementId')::uuid AND revision=(copy->>'newRevision')::bigint;
  SELECT o.command_type,o.state,o.schema_version,o.result_schema_version,o.recovery_epoch,o.actor_id,o.result INTO STRICT child FROM crest_private.operations o WHERE o.business_id=business AND o.operation_id=after_draft.operation_id;
  IF after_draft.revision<>before_draft.revision+1 OR after_draft.allocations IS DISTINCT FROM before_draft.allocations OR after_draft.movement_from_on<>before_draft.movement_from_on OR after_draft.recorded_by<>saved.created_by
  OR after_draft.reason IS DISTINCT FROM 'Period reopened: '||period.starts_on::text||' through '||period.through_on::text||'. Review '||saved.id::text||'.'
  OR copy->>'operationId' IS DISTINCT FROM after_draft.operation_id::text OR copy->'receipt' IS DISTINCT FROM crest.statement_match_draft_receipt(after_draft)
  OR(child.command_type,child.state,child.schema_version,child.result_schema_version,child.recovery_epoch,child.actor_id,child.result) IS DISTINCT FROM('finance.statement_match_draft.save'::text,'committed'::text,1,2,saved.recovery_epoch,saved.created_by,copy->'receipt') THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='PERIOD_REOPEN_DEPENDENCY_HISTORY_REQUIRED';END IF;
 END LOOP;
 IF cardinality(statements)<>(SELECT count(DISTINCT r->>'statementId') FROM jsonb_array_elements(saved.invalidated_reconciliations) r) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='PERIOD_REOPEN_DEPENDENCY_HISTORY_REQUIRED';END IF;
 result:=jsonb_build_object('schemaVersion',1,'profile','crest.period-reopening.v1','businessId',business,'reopeningId',saved.id,'periodId',saved.period_id,'scope',saved.period_scope,'lockedGeneration',saved.locked_generation::text,'reopenedGeneration',saved.reopened_generation::text,'priorLock',saved.prior_lock_snapshot,'priorLockSha256',saved.prior_lock_sha256,'newLockId',saved.new_lock_id,'reconciliationHeads',saved.reconciliation_heads,'invalidatedReconciliations',saved.invalidated_reconciliations,'draftCopies',saved.draft_copies,'reason',saved.reason,'operationId',saved.operation_id,'recoveryEpoch',saved.recovery_epoch,'actorId',saved.created_by,'recordedAt',to_char(saved.created_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),'periodGenerationAdvanced',true,'dependentReviewRequired',true,'postedHistoryChanged',false,'originalLockEvidenceRetained',true);
 SELECT o.command_type,o.state,o.schema_version,o.result_schema_version,o.actor_id,o.created_by,o.recovery_epoch,o.origin,o.import_row_id,o.result,o.payload_hash INTO STRICT op FROM crest_private.operations o WHERE o.business_id=business AND o.operation_id=saved.operation_id;
 IF(op.command_type,op.state,op.schema_version,op.result_schema_version,op.actor_id,op.created_by,op.recovery_epoch,op.origin) IS DISTINCT FROM('finance.period.reopen'::text,'committed'::text,1,1,saved.created_by,saved.created_by,saved.recovery_epoch,'manual'::text) OR op.import_row_id IS NOT NULL OR op.result IS DISTINCT FROM result
 OR op.payload_hash<>encode(sha256(convert_to(jsonb_build_array('finance.period.reopen',1,business,saved.created_by,saved.recovery_epoch,jsonb_build_object('reference',jsonb_build_object('operationId',saved.operation_id,'recoveryEpoch',saved.recovery_epoch,'reopeningId',saved.id),'periodId',saved.period_id,'expectedGeneration',saved.locked_generation::text,'reason',saved.reason))::text,'UTF8')),'hex')
 OR EXISTS(SELECT FROM crest.atomic_finance_groups g WHERE(g.business_id,g.operation_id)=(business,saved.operation_id))
 OR NOT EXISTS(SELECT FROM crest_private.audit_events a WHERE a.business_id=business AND a.operation_id=saved.operation_id AND a.entity_kind='accounting_period_reopenings' AND a.entity_id=saved.id AND a.action='reopen' AND a.entity_version=1 AND a.reason=saved.reason AND a.actor_id=saved.created_by AND a.created_by=saved.created_by AND a.delta=jsonb_build_object('schemaVersion',1,'before',NULL,'after',result)) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='PERIOD_REOPEN_HISTORY_REQUIRED';END IF;
 RETURN result;
END $receipt$;
REVOKE ALL ON FUNCTION crest_private.period_reopening_receipt(uuid,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.period_reopening_receipt(uuid,uuid) TO crest_finance_account_owner;
CREATE FUNCTION crest_private.verify_period_reopening() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $verify$
BEGIN PERFORM crest_private.period_reopening_receipt(NEW.business_id,NEW.id);RETURN NULL;END $verify$;
CREATE FUNCTION crest_private.verify_period_reopening_lock() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $verify$
DECLARE reopening uuid;BEGIN SELECT r.id INTO STRICT reopening FROM crest.accounting_period_reopenings r WHERE r.business_id=NEW.business_id AND r.operation_id=NEW.operation_id;PERFORM crest_private.period_reopening_receipt(NEW.business_id,reopening);RETURN NULL;END $verify$;
REVOKE ALL ON FUNCTION crest_private.verify_period_reopening(),crest_private.verify_period_reopening_lock() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.verify_period_reopening(),crest_private.verify_period_reopening_lock() TO crest_schema_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
SET LOCAL ROLE crest_schema_owner;
CREATE CONSTRAINT TRIGGER period_reopening_verified AFTER INSERT ON crest.accounting_period_reopenings DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION crest_private.verify_period_reopening();
CREATE CONSTRAINT TRIGGER period_reopening_lock_verified AFTER INSERT ON crest.accounting_period_locks DEFERRABLE INITIALLY DEFERRED FOR EACH ROW WHEN(NEW.state='reopened') EXECUTE FUNCTION crest_private.verify_period_reopening_lock();
RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.reopen_fictional_accounting_period(
 credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,epoch uuid,body jsonb
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on SET timezone='UTC' SET datestyle='ISO, YMD' AS $reopen$
DECLARE ref jsonb;operation uuid;reopening uuid;expected bigint;digest text;old crest_private.operations;prior crest.accounting_period_locks;period crest.accounting_periods;prior_snapshot jsonb;prior_sha text;heads jsonb;affected jsonb;copies jsonb:='[]';item record;draft crest.statement_match_draft_revisions;child_op uuid;child jsonb;new_lock uuid:=gen_random_uuid();claimed uuid;saved_receipt jsonb;
BEGIN
 IF jsonb_typeof(body) IS DISTINCT FROM 'object' OR NOT body?&ARRAY['reference','periodId','expectedGeneration','reason'] OR body-ARRAY['reference','periodId','expectedGeneration','reason']<>'{}'::jsonb OR octet_length(body::text)>16384 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='PERIOD_REOPEN_INPUT_REQUIRED';END IF;
 ref:=body->'reference';
 IF jsonb_typeof(ref) IS DISTINCT FROM 'object' OR NOT ref?&ARRAY['operationId','recoveryEpoch','reopeningId'] OR ref-ARRAY['operationId','recoveryEpoch','reopeningId']<>'{}'::jsonb OR EXISTS(SELECT FROM jsonb_each(ref) x WHERE jsonb_typeof(x.value) IS DISTINCT FROM 'string' OR x.value#>>'{}'!~'^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$') OR(SELECT count(DISTINCT x.value) FROM jsonb_each(ref) x)<>3
 OR jsonb_typeof(body->'periodId') IS DISTINCT FROM 'string' OR body->>'periodId'!~'^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$' OR jsonb_typeof(body->'expectedGeneration') IS DISTINCT FROM 'string' OR body->>'expectedGeneration'!~'^[1-9][0-9]{0,18}$' OR(body->>'expectedGeneration')::numeric>=9223372036854775807 OR(body->>'expectedGeneration')::numeric%2<>1
 OR jsonb_typeof(body->'reason') IS DISTINCT FROM 'string' OR char_length(body->>'reason') NOT BETWEEN 1 AND 1000 OR body->>'reason'<>btrim(body->>'reason') OR body->>'reason'~'[[:cntrl:]]' OR epoch IS NULL OR(ref->>'recoveryEpoch')::uuid<>epoch THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='PERIOD_REOPEN_INPUT_REQUIRED';END IF;
 operation:=(ref->>'operationId')::uuid;reopening:=(ref->>'reopeningId')::uuid;expected:=(body->>'expectedGeneration')::bigint;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id',operation::text,true);
 IF NOT EXISTS(SELECT FROM crest.memberships m WHERE(m.business_id,m.actor_id,m.role,m.active)=(business,actor,'owner',true)) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='PERIOD_REOPEN_OWNER_REQUIRED';END IF;
 PERFORM id FROM crest_private.finance_controls WHERE business_id=business FOR UPDATE;IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='FINANCE_ACCOUNT_SETUP_REQUIRED';END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 digest:=encode(sha256(convert_to(jsonb_build_array('finance.period.reopen',1,business,actor,epoch,body)::text,'UTF8')),'hex');
 SELECT * INTO old FROM crest_private.operations WHERE business_id=business AND operation_id=operation;
 IF FOUND THEN IF(old.command_type,old.state,old.recovery_epoch,old.payload_hash) IS DISTINCT FROM('finance.period.reopen'::text,'committed'::text,epoch,digest) THEN RETURN jsonb_build_object('state','conflict','reason','operation');END IF;RETURN jsonb_build_object('state','committed','receipt',crest_private.period_reopening_receipt(business,reopening));END IF;
 SELECT * INTO STRICT period FROM crest.accounting_periods p WHERE p.business_id=business AND p.id=(body->>'periodId')::uuid;
 SELECT * INTO prior FROM crest.accounting_period_locks l WHERE l.business_id=business AND l.period_id=period.id ORDER BY l.generation DESC LIMIT 1;
 IF prior.id IS NULL OR prior.generation<>expected OR prior.state<>'locked' THEN RETURN jsonb_build_object('state','conflict','reason','generation');END IF;
 prior_snapshot:=crest_private.period_lock_original(prior);prior_sha:=encode(sha256(convert_to(prior_snapshot::text,'UTF8')),'hex');heads:=crest_private.period_reopening_heads(business);affected:=crest_private.period_reopening_affected(business,period.id,heads);
 INSERT INTO crest_private.operations(business_id,operation_id,actor_id,command_type,schema_version,recovery_epoch,payload_hash,created_by,origin) VALUES(business,operation,actor,'finance.period.reopen',1,epoch,digest,actor,'manual') ON CONFLICT(business_id,operation_id) DO NOTHING RETURNING id INTO claimed;
 IF claimed IS NULL THEN RETURN jsonb_build_object('state','conflict','reason','operation');END IF;
 INSERT INTO crest.accounting_period_locks(id,business_id,period_id,generation,state,evidence_ref,created_by,operation_id) VALUES(new_lock,business,period.id,expected+1,'reopened','crest.period-reopening.v1:'||reopening::text||':'||prior_sha,actor,operation);
 FOR item IN SELECT DISTINCT(x->>'statementId')::uuid AS statement_id FROM jsonb_array_elements(affected) x ORDER BY statement_id LOOP
  SELECT * INTO STRICT draft FROM crest.statement_match_draft_revisions d WHERE d.business_id=business AND d.statement_id=item.statement_id ORDER BY d.revision DESC LIMIT 1;
  child_op:=gen_random_uuid();child:=crest_commands.save_fictional_statement_match_draft_v2($1,$2,$3,$4,$5,$6,$7,$8,$9,child_op,item.statement_id,draft.revision,draft.allocations,'Period reopened: '||period.starts_on::text||' through '||period.through_on::text||'. Review '||reopening::text||'.',draft.movement_from_on);
  IF child->>'state' IS DISTINCT FROM 'committed' THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='PERIOD_REOPEN_DEPENDENCY_CONFLICT';END IF;
  copies:=copies||jsonb_build_array(jsonb_build_object('statementId',item.statement_id,'priorRevision',draft.revision::text,'newRevision',(draft.revision+1)::text,'operationId',child_op,'receipt',child->'receipt'));
 END LOOP;
 IF octet_length(copies::text)>6291456 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='PERIOD_REOPEN_DEPENDENCY_CAPACITY_REQUIRED';END IF;
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id',operation::text,true);
 INSERT INTO crest.accounting_period_reopenings(id,business_id,period_id,locked_generation,prior_lock_id,new_lock_id,prior_lock_snapshot,prior_lock_sha256,period_scope,reconciliation_heads,invalidated_reconciliations,draft_copies,reason,operation_id,recovery_epoch,created_by) VALUES(reopening,business,period.id,expected,prior.id,new_lock,prior_snapshot,prior_sha,jsonb_build_object('startsOn',period.starts_on,'throughOn',period.through_on,'timeZone',period.time_zone),heads,affected,copies,body->>'reason',operation,epoch,actor);
 SELECT jsonb_build_object('schemaVersion',1,'profile','crest.period-reopening.v1','businessId',business,'reopeningId',r.id,'periodId',r.period_id,'scope',r.period_scope,'lockedGeneration',r.locked_generation::text,'reopenedGeneration',r.reopened_generation::text,'priorLock',r.prior_lock_snapshot,'priorLockSha256',r.prior_lock_sha256,'newLockId',r.new_lock_id,'reconciliationHeads',r.reconciliation_heads,'invalidatedReconciliations',r.invalidated_reconciliations,'draftCopies',r.draft_copies,'reason',r.reason,'operationId',r.operation_id,'recoveryEpoch',r.recovery_epoch,'actorId',r.created_by,'recordedAt',to_char(r.created_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),'periodGenerationAdvanced',true,'dependentReviewRequired',true,'postedHistoryChanged',false,'originalLockEvidenceRetained',true) INTO saved_receipt FROM crest.accounting_period_reopenings r WHERE(r.business_id,r.id)=(business,reopening);
 INSERT INTO crest_private.audit_events(business_id,operation_id,actor_id,created_by,entity_kind,entity_id,entity_version,action,reason,delta,origin) VALUES(business,operation,actor,actor,'accounting_period_reopenings',reopening,1,'reopen',body->>'reason',jsonb_build_object('schemaVersion',1,'before',NULL,'after',saved_receipt),'manual');
 UPDATE crest_private.operations SET state='committed',result_schema_version=1,result=saved_receipt WHERE business_id=business AND operation_id=operation;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 RETURN jsonb_build_object('state','committed','receipt',saved_receipt);
END $reopen$;
REVOKE ALL ON FUNCTION crest_commands.reopen_fictional_accounting_period(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,jsonb) FROM PUBLIC;
CREATE FUNCTION crest_commands.lookup_fictional_period_reopening(credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,original_epoch uuid,original_operation uuid,original_reopening uuid) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $lookup$
DECLARE saved crest_private.operations;result jsonb;
BEGIN
 IF original_epoch IS NULL OR original_operation IS NULL OR original_reopening IS NULL OR original_operation IN(original_epoch,original_reopening) OR original_epoch=original_reopening THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='PERIOD_REOPEN_INPUT_REQUIRED';END IF;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id',original_operation::text,true);
 SELECT * INTO saved FROM crest_private.operations WHERE business_id=business AND operation_id=original_operation;
 IF NOT FOUND THEN RETURN jsonb_build_object('state',CASE WHEN EXISTS(SELECT FROM crest_private.business_recovery_authorities WHERE business_id=business AND active_epoch=original_epoch) THEN 'absent' ELSE 'review_required' END);END IF;
 IF(saved.command_type,saved.state,saved.recovery_epoch) IS DISTINCT FROM('finance.period.reopen'::text,'committed'::text,original_epoch) OR saved.result->>'reopeningId' IS DISTINCT FROM original_reopening::text THEN RETURN jsonb_build_object('state','review_required');END IF;
 result:=crest_private.period_reopening_receipt(business,original_reopening);PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);RETURN jsonb_build_object('state','committed','receipt',result);
END $lookup$;
REVOKE ALL ON FUNCTION crest_commands.lookup_fictional_period_reopening(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;

-- Next exact component: period_reopening_retirement167
-- Held167 interrupted reopening recovery. No normal runtime grants.
RESET ROLE;
DO $baseline$ BEGIN
 IF(SELECT count(*) FROM supabase_migrations.schema_migrations)<>166 OR to_regclass('crest.accounting_period_reopenings') IS NULL THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='PERIOD_REOPEN_BASE_REQUIRED';END IF;
END $baseline$;
SET LOCAL ROLE crest_schema_owner;
CREATE POLICY period_reopen_retire_operation_read ON crest_private.operations FOR SELECT TO crest_finance_account_owner USING(command_type='finance.period.reopen.retire' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
CREATE POLICY period_reopen_retire_operation_claim ON crest_private.operations FOR INSERT TO crest_finance_account_owner WITH CHECK(command_type='finance.period.reopen.retire' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND created_by=actor_id AND state='pending' AND schema_version=1 AND origin='manual' AND import_row_id IS NULL);
CREATE POLICY period_reopen_retire_operation_finish ON crest_private.operations FOR UPDATE TO crest_finance_account_owner USING(command_type='finance.period.reopen.retire' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND state='pending') WITH CHECK(command_type='finance.period.reopen.retire' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND state='committed' AND result_schema_version=1);
CREATE POLICY period_reopen_retire_operation_integrity ON crest_private.operations FOR SELECT TO crest_finance_integrity_owner USING(command_type='finance.period.reopen.retire');
CREATE POLICY period_reopen_retire_audit_append ON crest_private.audit_events FOR INSERT TO crest_finance_account_owner WITH CHECK(entity_kind='accounting_period_reopenings' AND action='retire' AND entity_version=1 AND origin='manual' AND import_row_id IS NULL AND reason IS NOT NULL AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND created_by=actor_id);
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.period_reopening_retirement_receipt(business uuid,operation uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER
SET search_path=pg_catalog,pg_temp SET row_security=on AS $receipt$
DECLARE o record;r jsonb;retire_reason text;
BEGIN
 SELECT q.command_type,q.state,q.schema_version,q.result_schema_version,q.result,q.actor_id,q.created_by,q.origin,q.import_row_id,q.payload_hash,q.recovery_epoch INTO STRICT o FROM crest_private.operations q WHERE q.business_id=business AND q.operation_id=operation;
 r:=o.result;retire_reason:=r->>'reason';
 IF(o.command_type,o.state,o.schema_version,o.result_schema_version,o.created_by,o.origin) IS DISTINCT FROM('finance.period.reopen.retire'::text,'committed'::text,1,1,o.actor_id,'manual'::text) OR o.import_row_id IS NOT NULL
 OR r IS DISTINCT FROM jsonb_build_object('schemaVersion',1,'profile','crest.period-reopening-retirement.v1','businessId',business,'operationId',operation,'reopeningId',r->>'reopeningId','originalEpoch',r->>'originalEpoch','reviewEpoch',o.recovery_epoch,'reason',retire_reason,'auditEventId',r->>'auditEventId')
 OR r->>'reopeningId' IS NULL OR r->>'originalEpoch' IS NULL OR r->>'auditEventId' IS NULL
 OR retire_reason IS NULL OR char_length(retire_reason) NOT BETWEEN 1 AND 1000 OR retire_reason<>btrim(retire_reason) OR retire_reason~'[[:cntrl:]]'
 OR o.payload_hash<>encode(sha256(convert_to(jsonb_build_array('finance.period.reopen.retire',1,business,o.actor_id,o.recovery_epoch,(r->>'originalEpoch')::uuid,operation,(r->>'reopeningId')::uuid,retire_reason)::text,'UTF8')),'hex')
 OR EXISTS(SELECT FROM crest.accounting_period_reopenings a WHERE a.business_id=business AND(a.id=(r->>'reopeningId')::uuid OR a.operation_id=operation))
 OR EXISTS(SELECT FROM crest.accounting_period_locks l WHERE l.business_id=business AND l.operation_id=operation)
 OR EXISTS(SELECT FROM crest.atomic_finance_groups g WHERE g.business_id=business AND g.operation_id=operation)
 OR NOT EXISTS(SELECT FROM crest_private.audit_events a WHERE(a.id,a.business_id,a.operation_id,a.actor_id,a.created_by,a.entity_kind,a.entity_id,a.entity_version,a.action,a.reason,a.origin)=((r->>'auditEventId')::uuid,business,operation,o.actor_id,o.actor_id,'accounting_period_reopenings',(r->>'reopeningId')::uuid,1,'retire',retire_reason,'manual') AND a.import_row_id IS NULL AND a.delta=jsonb_build_object('schemaVersion',1,'before',NULL,'after',r))
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='PERIOD_REOPEN_RETIREMENT_REQUIRED';END IF;
 RETURN r;
END $receipt$;
REVOKE ALL ON FUNCTION crest_private.period_reopening_retirement_receipt(uuid,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.period_reopening_retirement_receipt(uuid,uuid) TO crest_finance_account_owner;
CREATE FUNCTION crest_private.period_reopening_id_retired(business uuid,reopening uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $retired$
 SELECT EXISTS(SELECT FROM crest_private.operations o WHERE o.business_id=business AND o.command_type='finance.period.reopen.retire' AND o.state='committed' AND o.result->>'reopeningId'=reopening::text)
$retired$;
REVOKE ALL ON FUNCTION crest_private.period_reopening_id_retired(uuid,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.period_reopening_id_retired(uuid,uuid) TO crest_finance_account_owner;
CREATE FUNCTION crest_private.verify_period_reopening_retirement() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $verify$
BEGIN PERFORM crest_private.period_reopening_retirement_receipt(NEW.business_id,NEW.operation_id);RETURN NULL;END $verify$;
CREATE FUNCTION crest_private.refuse_retired_period_reopening() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $fence$
BEGIN
 IF EXISTS(SELECT FROM crest_private.operations o WHERE o.business_id=NEW.business_id AND o.command_type='finance.period.reopen.retire' AND o.state='committed' AND o.result->>'reopeningId'=NEW.id::text) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='PERIOD_REOPEN_RETIRED';END IF;RETURN NEW;
END $fence$;
REVOKE ALL ON FUNCTION crest_private.verify_period_reopening_retirement(),crest_private.refuse_retired_period_reopening() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.verify_period_reopening_retirement(),crest_private.refuse_retired_period_reopening() TO crest_schema_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
SET LOCAL ROLE crest_schema_owner;
CREATE CONSTRAINT TRIGGER period_reopen_retirement_verified AFTER INSERT OR UPDATE ON crest_private.operations DEFERRABLE INITIALLY DEFERRED FOR EACH ROW WHEN(NEW.command_type='finance.period.reopen.retire' AND NEW.state='committed') EXECUTE FUNCTION crest_private.verify_period_reopening_retirement();
CREATE TRIGGER period_reopening_retired_id BEFORE INSERT ON crest.accounting_period_reopenings FOR EACH ROW EXECUTE FUNCTION crest_private.refuse_retired_period_reopening();
RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.lock_fictional_period_reopening_save(credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,epoch uuid) RETURNS jsonb LANGUAGE sql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $fence$
 SELECT crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true)
$fence$;
REVOKE ALL ON FUNCTION crest_commands.lock_fictional_period_reopening_save(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid) FROM PUBLIC;
CREATE FUNCTION crest_commands.lookup_fictional_period_reopening_current(credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,original_epoch uuid,original_operation uuid,original_reopening uuid) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $lookup$
DECLARE saved crest_private.operations;receipt jsonb;
BEGIN
 IF original_epoch IS NULL OR original_operation IS NULL OR original_reopening IS NULL OR original_operation IN(original_epoch,original_reopening) OR original_epoch=original_reopening THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='PERIOD_REOPEN_INPUT_REQUIRED';END IF;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id',original_operation::text,true);
 SELECT * INTO saved FROM crest_private.operations o WHERE o.business_id=business AND o.operation_id=original_operation;
 IF FOUND AND saved.command_type='finance.period.reopen.retire' AND saved.state='committed' THEN
  receipt:=crest_private.period_reopening_retirement_receipt(business,original_operation);
  IF(receipt->>'reopeningId',receipt->>'originalEpoch') IS DISTINCT FROM(original_reopening::text,original_epoch::text) THEN RETURN jsonb_build_object('state','review_required');END IF;
  PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);RETURN jsonb_build_object('state','retired','receipt',receipt);
 END IF;
 RETURN crest_commands.lookup_fictional_period_reopening($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11);
END $lookup$;
REVOKE ALL ON FUNCTION crest_commands.lookup_fictional_period_reopening_current(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid) FROM PUBLIC;
CREATE FUNCTION crest_commands.retire_fictional_period_reopening(credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,review_epoch uuid,original_epoch uuid,original_operation uuid,original_reopening uuid,reason text) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $retire$
DECLARE original jsonb;receipt jsonb;digest text;claimed uuid;audit uuid:=gen_random_uuid();
BEGIN
 IF reason IS NULL OR char_length(reason) NOT BETWEEN 1 AND 1000 OR reason<>btrim(reason) OR reason~'[[:cntrl:]]' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='PERIOD_REOPEN_INPUT_REQUIRED';END IF;
 -- Acquire UPDATE authority before any shared original lookup; standalone recovery is read-only.
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id',original_operation::text,true);
 IF NOT EXISTS(SELECT FROM crest.memberships m WHERE(m.business_id,m.actor_id,m.role,m.active)=(business,actor,'owner',true)) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='PERIOD_REOPEN_OWNER_REQUIRED';END IF;
 PERFORM id FROM crest_private.finance_controls WHERE business_id=business FOR UPDATE;IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='FINANCE_ACCOUNT_SETUP_REQUIRED';END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 original:=crest_commands.lookup_fictional_period_reopening_current($1,$2,$3,$4,$5,$6,$7,$8,$10,$11,$12);
 IF original->>'state' IN('committed','retired') THEN RETURN original;END IF;
 IF EXISTS(SELECT FROM crest_private.operations o WHERE o.business_id=business AND o.operation_id=original_operation) OR EXISTS(SELECT FROM crest.accounting_period_reopenings a WHERE a.business_id=business AND(a.id=original_reopening OR a.operation_id=original_operation)) OR crest_private.period_reopening_id_retired(business,original_reopening) THEN RETURN jsonb_build_object('state','review_required');END IF;
 receipt:=jsonb_build_object('schemaVersion',1,'profile','crest.period-reopening-retirement.v1','businessId',business,'operationId',original_operation,'reopeningId',original_reopening,'originalEpoch',original_epoch,'reviewEpoch',review_epoch,'reason',reason,'auditEventId',audit);
 digest:=encode(sha256(convert_to(jsonb_build_array('finance.period.reopen.retire',1,business,actor,review_epoch,original_epoch,original_operation,original_reopening,reason)::text,'UTF8')),'hex');
 INSERT INTO crest_private.operations(business_id,operation_id,actor_id,command_type,schema_version,recovery_epoch,payload_hash,created_by,origin) VALUES(business,original_operation,actor,'finance.period.reopen.retire',1,review_epoch,digest,actor,'manual') ON CONFLICT(business_id,operation_id) DO NOTHING RETURNING id INTO claimed;
 IF claimed IS NULL THEN RETURN crest_commands.lookup_fictional_period_reopening_current($1,$2,$3,$4,$5,$6,$7,$8,$10,$11,$12);END IF;
 INSERT INTO crest_private.audit_events(id,business_id,operation_id,actor_id,created_by,entity_kind,entity_id,entity_version,action,reason,delta,origin) VALUES(audit,business,original_operation,actor,actor,'accounting_period_reopenings',original_reopening,1,'retire',reason,jsonb_build_object('schemaVersion',1,'before',NULL,'after',receipt),'manual');
 UPDATE crest_private.operations o SET state='committed',result_schema_version=1,result=receipt WHERE o.business_id=business AND o.operation_id=original_operation;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 RETURN jsonb_build_object('state','retired','receipt',receipt);
END $retire$;
REVOKE ALL ON FUNCTION crest_commands.retire_fictional_period_reopening(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,text) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;

-- Next exact component: period_reopening_sources167
-- Held167 complete reopening vocabulary23 on exact166; no normal admission.
RESET ROLE;
DO $baseline$ BEGIN
 IF (SELECT count(*) FROM supabase_migrations.schema_migrations)<>166 OR NOT EXISTS(SELECT FROM supabase_migrations.schema_migrations WHERE version='20270526185000' AND name='owner_custody_interval_history') OR to_regclass('crest.accounting_period_reopenings') IS NULL
 OR (SELECT encode(sha256(convert_to(replace(prosrc,E'\r\n',E'\n'),'UTF8')),'hex') FROM pg_proc WHERE oid='crest_commands.business_source_page_v22(uuid,text,text,text[],integer)'::regprocedure) IS DISTINCT FROM 'f8ad696e8011d5608683235821fc22c82deed563de0a78145695bc3e1a4c3a27'
 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='PERIOD_REOPEN_SOURCE_BASE_REQUIRED';END IF;
END $baseline$;
SET LOCAL ROLE crest_schema_owner;
GRANT SELECT(id,business_id,period_id,locked_generation,reopened_generation,prior_lock_id,new_lock_id,prior_lock_snapshot,prior_lock_sha256,period_scope,reconciliation_heads,invalidated_reconciliations,draft_copies,reason,operation_id,recovery_epoch,created_by,created_at) ON crest.accounting_period_reopenings TO crest_business_source_owner;
CREATE POLICY current_business_source_scope ON crest.accounting_period_reopenings FOR SELECT TO crest_business_source_owner USING(business_id=nullif(current_setting('crest.business_source_business',true),'')::uuid);
CREATE FUNCTION crest_private.business_source_dictionary_v23() RETURNS TABLE(source_name text,fields text[],business_column text)
LANGUAGE sql STABLE SET search_path=pg_catalog,pg_temp AS $dictionary$
 SELECT * FROM crest_private.business_source_dictionary_v22()
 UNION ALL SELECT 'crest.accounting_period_reopenings',ARRAY['id','business_id','period_id','locked_generation','reopened_generation','prior_lock_id','new_lock_id','prior_lock_snapshot','prior_lock_sha256','period_scope','reconciliation_heads','invalidated_reconciliations','draft_copies','reason','operation_id','recovery_epoch','created_by','created_at'],'business_id'
$dictionary$;
REVOKE ALL ON FUNCTION crest_private.business_source_dictionary_v23() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.business_source_dictionary_v23() TO crest_business_source_owner;
CREATE FUNCTION crest_commands.business_source_page_v23(requested_business uuid,requested_source text,expected_snapshot text,after_key text[],page_size integer)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER
SET search_path=pg_catalog,pg_temp SET row_security=on SET timezone='UTC' SET datestyle='ISO, YMD' SET bytea_output='hex' SET extra_float_digits=3 AS $source$
DECLARE d record; source_oid oid; pk text[]; projection text; key_sql text; keys jsonb; data jsonb; snapshot_value text; token text; next_cursor jsonb; types jsonb;
BEGIN
 IF current_setting('transaction_isolation')<>'repeatable read' OR current_setting('transaction_read_only')<>'on'
 THEN RAISE EXCEPTION USING ERRCODE='25001',MESSAGE='BUSINESS_SOURCE_SNAPSHOT_REQUIRED'; END IF;
 IF page_size IS NULL OR page_size<1 OR page_size>100 OR requested_business IS NULL
  OR (after_key IS NOT NULL AND (expected_snapshot IS NULL OR cardinality(after_key)<1 OR cardinality(after_key)>16 OR array_position(after_key,NULL) IS NOT NULL))
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='BUSINESS_SOURCE_REQUEST_REQUIRED'; END IF;
 SELECT * INTO d FROM crest_private.business_source_dictionary_v23() WHERE source_name=requested_source;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='BUSINESS_SOURCE_REQUEST_REQUIRED'; END IF;
 PERFORM crest_commands.business_configuration_export_context(requested_business);
 PERFORM set_config('crest.business_source_business',requested_business::text,true);
 snapshot_value:=pg_current_snapshot()::text;
 IF octet_length(snapshot_value)>16384 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='BUSINESS_SOURCE_LIMIT'; END IF;
 token:=encode(sha256(convert_to(jsonb_build_array('crest.business.rows/period-reopening-sources-v1',requested_business,pg_backend_pid(),transaction_timestamp(),snapshot_value)::text,'UTF8')),'hex');
 IF expected_snapshot IS NOT NULL AND expected_snapshot<>token THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='BUSINESS_SOURCE_SNAPSHOT_CHANGED'; END IF;
 source_oid:=to_regclass(d.source_name);
 IF d.source_name=ANY(ARRAY['crest.accounting_period_reopenings','crest.owner_custody_initial_reviews','crest.owner_funding_splits','crest.owner_external_alias_actions','crest.owner_external_match_actions','crest.owner_external_envelopes','crest.owner_external_evidence_revisions','crest.owner_actual_capital_returns','crest.owner_contribution_movements','crest.owner_funding_corrections','crest.owner_funding_correction_consumptions','crest.owner_contribution_lots','crest.owner_obligations','crest.financial_events','crest.owner_custody_range_movements','crest.owner_capital_return_reversals','crest.journal_lines']) AND (d.fields IS DISTINCT FROM(SELECT array_agg(a.attname::text ORDER BY a.attnum) FROM pg_attribute a WHERE a.attrelid=source_oid AND a.attnum>0 AND NOT a.attisdropped)
 OR NOT EXISTS(SELECT FROM pg_class WHERE oid=source_oid AND relkind='r' AND relowner='crest_schema_owner'::regrole AND relrowsecurity AND relforcerowsecurity))
 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_EXTERNAL_MATCH_SOURCE_SCHEMA_REQUIRED';END IF;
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
RESET ROLE;ALTER FUNCTION crest_commands.business_source_page_v23(uuid,text,text,text[],integer) OWNER TO crest_business_source_owner;
REVOKE ALL ON FUNCTION crest_commands.business_source_page_v23(uuid,text,text,text[],integer) FROM PUBLIC;

-- Next exact component: ordered_reopening_sources167
-- Held167 combined ordered-review/reopening source cohort. No normal admission.
RESET ROLE;
DO $base$ BEGIN
 IF (SELECT count(*) FROM supabase_migrations.schema_migrations)<>166 OR to_regprocedure('crest_private.business_source_dictionary_ordered_custody167()') IS NULL OR to_regclass('crest.accounting_period_reopenings') IS NULL THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='ORDERED_REOPENING_SOURCE_BASE_REQUIRED';END IF;
END $base$;
SET LOCAL ROLE crest_schema_owner;
CREATE FUNCTION crest_private.business_source_dictionary_ordered_reopening167() RETURNS TABLE(source_name text,fields text[],business_column text) LANGUAGE sql STABLE SET search_path=pg_catalog,pg_temp AS $dictionary$
 SELECT * FROM crest_private.business_source_dictionary_ordered_custody167()
 UNION ALL SELECT source_name,fields,business_column FROM crest_private.business_source_dictionary_v23() WHERE source_name='crest.accounting_period_reopenings';
$dictionary$;
REVOKE ALL ON FUNCTION crest_private.business_source_dictionary_ordered_reopening167() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.business_source_dictionary_ordered_reopening167() TO crest_business_source_owner;
RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands TO crest_business_source_owner;
SET LOCAL ROLE crest_schema_owner;
CREATE FUNCTION crest_commands.business_source_page_ordered_reopening167(requested_business uuid,requested_source text,expected_snapshot text,after_key text[],page_size integer)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER
SET search_path=pg_catalog,pg_temp SET row_security=on SET timezone='UTC' SET datestyle='ISO, YMD' SET bytea_output='hex' SET extra_float_digits=3 AS $source$
DECLARE d record; source_oid oid; pk text[]; projection text; key_sql text; keys jsonb; data jsonb; snapshot_value text; token text; next_cursor jsonb; types jsonb;
BEGIN
 IF current_setting('transaction_isolation')<>'repeatable read' OR current_setting('transaction_read_only')<>'on'
 THEN RAISE EXCEPTION USING ERRCODE='25001',MESSAGE='BUSINESS_SOURCE_SNAPSHOT_REQUIRED'; END IF;
 IF page_size IS NULL OR page_size<1 OR page_size>100 OR requested_business IS NULL
  OR (after_key IS NOT NULL AND (expected_snapshot IS NULL OR cardinality(after_key)<1 OR cardinality(after_key)>16 OR array_position(after_key,NULL) IS NOT NULL))
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='BUSINESS_SOURCE_REQUEST_REQUIRED'; END IF;
 SELECT * INTO d FROM crest_private.business_source_dictionary_ordered_reopening167() WHERE source_name=requested_source;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='BUSINESS_SOURCE_REQUEST_REQUIRED'; END IF;
 PERFORM crest_commands.business_configuration_export_context(requested_business);
 PERFORM set_config('crest.business_source_business',requested_business::text,true);
 snapshot_value:=pg_current_snapshot()::text;
 IF octet_length(snapshot_value)>16384 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='BUSINESS_SOURCE_LIMIT'; END IF;
 token:=encode(sha256(convert_to(jsonb_build_array('crest.business.rows/ordered-reopening-sources-v1',requested_business,pg_backend_pid(),transaction_timestamp(),snapshot_value)::text,'UTF8')),'hex');
 IF expected_snapshot IS NOT NULL AND expected_snapshot<>token THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='BUSINESS_SOURCE_SNAPSHOT_CHANGED'; END IF;
 source_oid:=to_regclass(d.source_name);
 IF d.source_name=ANY(ARRAY['crest.owner_external_evidence_order_heads','crest.owner_external_evidence_order_entries','crest.accounting_period_reopenings','crest.owner_custody_initial_reviews','crest.owner_funding_splits','crest.owner_external_alias_actions','crest.owner_external_match_actions','crest.owner_external_envelopes','crest.owner_external_evidence_revisions','crest.owner_actual_capital_returns','crest.owner_contribution_movements','crest.owner_funding_corrections','crest.owner_funding_correction_consumptions','crest.owner_contribution_lots','crest.owner_obligations','crest.financial_events','crest.owner_custody_range_movements','crest.owner_capital_return_reversals','crest.journal_lines']) AND (d.fields IS DISTINCT FROM(SELECT array_agg(a.attname::text ORDER BY a.attnum) FROM pg_attribute a WHERE a.attrelid=source_oid AND a.attnum>0 AND NOT a.attisdropped)
 OR NOT EXISTS(SELECT FROM pg_class WHERE oid=source_oid AND relkind='r' AND relowner='crest_schema_owner'::regrole AND relrowsecurity AND relforcerowsecurity))
 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_EXTERNAL_MATCH_SOURCE_SCHEMA_REQUIRED';END IF;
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
ALTER FUNCTION crest_commands.business_source_page_ordered_reopening167(uuid,text,text,text[],integer) OWNER TO crest_business_source_owner;
REVOKE ALL ON FUNCTION crest_commands.business_source_page_ordered_reopening167(uuid,text,text,text[],integer) FROM PUBLIC;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_business_source_owner;

RESET ROLE;

-- Explicit runtime/source/backup handoff follows exact core.
-- Normal167 runtime/source handoff candidate. Apply only after exact accepted core.
RESET ROLE;
DO $handoff_base$ DECLARE signature text; BEGIN
 IF (SELECT count(*) FROM supabase_migrations.schema_migrations)<>166 OR to_regprocedure('crest_private.business_source_dictionary_ordered_reopening167()') IS NULL OR (SELECT count(*) FROM crest_private.business_source_dictionary_ordered_reopening167())<>220 OR to_regprocedure('crest_commands.business_source_page_v25(uuid,text,text,text[],integer)') IS NOT NULL THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_WORKSPACE167_HANDOFF_BASE_REQUIRED';END IF;
 FOREACH signature IN ARRAY ARRAY[
'crest_commands.read_fictional_owner_custody_cutover_boundary(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid)',
'crest_commands.read_fictional_owner_custody_initial_interval_v2(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,date)',
'crest_commands.record_fictional_owner_custody_initial_review(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,jsonb)',
'crest_commands.read_fictional_owner_custody_initial_review_status(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid)',
'crest_commands.lookup_fictional_owner_custody_initial_review_current(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid)',
'crest_commands.retire_fictional_owner_custody_initial_review(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,text)',
'crest_commands.lock_fictional_owner_custody_initial_review_save(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid)',
'crest_commands.read_fictional_period_close_cost_inventory(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint)',
'crest_commands.lock_fictional_close_cost_review_save(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid)',
'crest_commands.lookup_fictional_close_cost_review(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,text,uuid)',
'crest_commands.save_fictional_close_cost_review(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,jsonb)',
'crest_commands.retire_fictional_close_cost_review(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,text,uuid,text)',
'crest_commands.read_fictional_close_cost_reviews(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint)',
'crest_commands.read_fictional_period_close_cost_inventory_v2(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint)',
'crest_commands.read_fictional_period_close_suspense_inventory(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint)',
'crest_commands.read_fictional_period_close_cost_duplicates(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint)',
'crest_commands.read_fictional_period_close_cost_duplicate_groups(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint)',
'crest_commands.lock_fictional_close_duplicate_review_save(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid)',
'crest_commands.lookup_fictional_close_duplicate_review(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid)',
'crest_commands.save_fictional_close_duplicate_review(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,jsonb)',
'crest_commands.retire_fictional_close_duplicate_review(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,uuid,text)',
'crest_commands.read_fictional_close_duplicate_reviews(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint)',
'crest_commands.lock_fictional_supplier_draft_cancellation(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid)',
'crest_commands.lookup_fictional_supplier_draft_cancellation(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,bigint)',
'crest_commands.cancel_fictional_supplier_bill_draft(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,jsonb)',
'crest_commands.retire_fictional_supplier_draft_cancellation(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,bigint,text)',
'crest_commands.read_fictional_period_close_cost_inventory_v3(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint)',
'crest_commands.read_fictional_supplier_draft_cancellation_states(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid[])',
'crest_commands.read_fictional_period_close_document_duplicates(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint)',
'crest_commands.read_fictional_period_close_document_duplicate_groups(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint)',
'crest_commands.lock_fictional_close_document_duplicate_review_save(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid)',
'crest_commands.lookup_fictional_close_document_duplicate_review(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid)',
'crest_commands.save_fictional_close_document_duplicate_review(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,jsonb)',
'crest_commands.retire_fictional_close_document_duplicate_review(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,uuid,text)',
'crest_commands.read_fictional_close_document_duplicate_reviews(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint)',
'crest_commands.cancel_fictional_supplier_bill_duplicate_expense(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,jsonb)',
'crest_commands.read_fictional_period_close_owner_ownership_inventory(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint)',
'crest_commands.read_fictional_period_close_custody_reviews(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint)',
'crest_commands.read_fictional_period_close_balance_controls_v6(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint)',
'crest_commands.save_fictional_period_close_physical_count_v167(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,bigint,jsonb)',
'crest_commands.read_fictional_period_close_physical_counts_v167(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint)',
'crest_commands.read_fictional_period_close_physical_count_history_v167(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint,uuid,bigint,integer)',
'crest_commands.save_fictional_period_close_work_review_v167(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,jsonb)',
'crest_commands.read_fictional_period_close_work_review_history_v167(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint,text,uuid,bigint)',
'crest_commands.read_fictional_period_close_balance_reviews_v167(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint)',
'crest_commands.read_fictional_owner_custody_initial_review_history(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint)',
'crest_commands.read_fictional_period_close_owner_matching(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint)',
'crest_commands.read_fictional_period_close_tax_classifications(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint)',
'crest_commands.read_fictional_period_close_custody_reviews_v2(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint)',
'crest_commands.reopen_fictional_accounting_period(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,jsonb)',
'crest_commands.lock_fictional_period_reopening_save(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid)',
'crest_commands.lookup_fictional_period_reopening_current(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid)',
'crest_commands.retire_fictional_period_reopening(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,text)'] LOOP
 IF NOT EXISTS(SELECT FROM pg_proc p WHERE p.oid=to_regprocedure(signature) AND p.prosecdef AND p.proowner='crest_finance_account_owner'::regrole AND p.proconfig @> ARRAY['search_path=pg_catalog, pg_temp','row_security=on'] AND NOT has_function_privilege('crest_web',p.oid,'EXECUTE') AND NOT has_function_privilege('crest_export',p.oid,'EXECUTE') AND NOT has_function_privilege('crest_backup_reader',p.oid,'EXECUTE')) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_WORKSPACE167_HANDOFF_ROUTINE_REQUIRED';END IF;
 END LOOP;
END $handoff_base$;
GRANT EXECUTE ON FUNCTION crest_commands.read_fictional_owner_custody_cutover_boundary(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.read_fictional_owner_custody_initial_interval_v2(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,date) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.record_fictional_owner_custody_initial_review(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,jsonb) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.read_fictional_owner_custody_initial_review_status(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.lookup_fictional_owner_custody_initial_review_current(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.retire_fictional_owner_custody_initial_review(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,text) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.lock_fictional_owner_custody_initial_review_save(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.read_fictional_period_close_cost_inventory(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.lock_fictional_close_cost_review_save(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.lookup_fictional_close_cost_review(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,text,uuid) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.save_fictional_close_cost_review(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,jsonb) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.retire_fictional_close_cost_review(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,text,uuid,text) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.read_fictional_close_cost_reviews(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.read_fictional_period_close_cost_inventory_v2(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.read_fictional_period_close_suspense_inventory(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.read_fictional_period_close_cost_duplicates(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.read_fictional_period_close_cost_duplicate_groups(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.lock_fictional_close_duplicate_review_save(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.lookup_fictional_close_duplicate_review(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.save_fictional_close_duplicate_review(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,jsonb) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.retire_fictional_close_duplicate_review(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,uuid,text) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.read_fictional_close_duplicate_reviews(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.lock_fictional_supplier_draft_cancellation(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.lookup_fictional_supplier_draft_cancellation(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,bigint) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.cancel_fictional_supplier_bill_draft(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,jsonb) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.retire_fictional_supplier_draft_cancellation(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,bigint,text) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.read_fictional_period_close_cost_inventory_v3(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.read_fictional_supplier_draft_cancellation_states(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid[]) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.read_fictional_period_close_document_duplicates(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.read_fictional_period_close_document_duplicate_groups(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.lock_fictional_close_document_duplicate_review_save(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.lookup_fictional_close_document_duplicate_review(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.save_fictional_close_document_duplicate_review(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,jsonb) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.retire_fictional_close_document_duplicate_review(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,uuid,text) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.read_fictional_close_document_duplicate_reviews(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.cancel_fictional_supplier_bill_duplicate_expense(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,jsonb) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.read_fictional_period_close_owner_ownership_inventory(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.read_fictional_period_close_custody_reviews(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.read_fictional_period_close_balance_controls_v6(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.save_fictional_period_close_physical_count_v167(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,bigint,jsonb) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.read_fictional_period_close_physical_counts_v167(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.read_fictional_period_close_physical_count_history_v167(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint,uuid,bigint,integer) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.save_fictional_period_close_work_review_v167(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,jsonb) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.read_fictional_period_close_work_review_history_v167(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint,text,uuid,bigint) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.read_fictional_period_close_balance_reviews_v167(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.read_fictional_owner_custody_initial_review_history(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.read_fictional_period_close_owner_matching(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.read_fictional_period_close_tax_classifications(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.read_fictional_period_close_custody_reviews_v2(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.reopen_fictional_accounting_period(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,jsonb) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.lock_fictional_period_reopening_save(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.lookup_fictional_period_reopening_current(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.retire_fictional_period_reopening(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,text) TO crest_finance_preview;
SET LOCAL ROLE crest_schema_owner;
GRANT SELECT ON crest.owner_custody_initial_reviews,crest.owner_external_evidence_order_heads,crest.owner_external_evidence_order_entries,crest.accounting_period_reopenings TO crest_backup_reader;
CREATE FUNCTION crest_private.business_source_dictionary_v25() RETURNS TABLE(source_name text,fields text[],business_column text) LANGUAGE sql STABLE SET search_path=pg_catalog,pg_temp AS $dictionary$ SELECT * FROM crest_private.business_source_dictionary_ordered_reopening167() $dictionary$;
REVOKE ALL ON FUNCTION crest_private.business_source_dictionary_v25() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.business_source_dictionary_v25() TO crest_business_source_owner;
RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands TO crest_business_source_owner;
SET LOCAL ROLE crest_schema_owner;
CREATE FUNCTION crest_commands.business_source_page_v25(requested_business uuid,requested_source text,expected_snapshot text,after_key text[],page_size integer)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER
SET search_path=pg_catalog,pg_temp SET row_security=on SET timezone='UTC' SET datestyle='ISO, YMD' SET bytea_output='hex' SET extra_float_digits=3 AS $source$
DECLARE d record; source_oid oid; pk text[]; projection text; key_sql text; keys jsonb; data jsonb; snapshot_value text; token text; next_cursor jsonb; types jsonb;
BEGIN
 IF current_setting('transaction_isolation')<>'repeatable read' OR current_setting('transaction_read_only')<>'on'
 THEN RAISE EXCEPTION USING ERRCODE='25001',MESSAGE='BUSINESS_SOURCE_SNAPSHOT_REQUIRED'; END IF;
 IF page_size IS NULL OR page_size<1 OR page_size>100 OR requested_business IS NULL
  OR (after_key IS NOT NULL AND (expected_snapshot IS NULL OR cardinality(after_key)<1 OR cardinality(after_key)>16 OR array_position(after_key,NULL) IS NOT NULL))
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='BUSINESS_SOURCE_REQUEST_REQUIRED'; END IF;
 SELECT * INTO d FROM crest_private.business_source_dictionary_v25() WHERE source_name=requested_source;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='BUSINESS_SOURCE_REQUEST_REQUIRED'; END IF;
 PERFORM crest_commands.business_configuration_export_context(requested_business);
 PERFORM set_config('crest.business_source_business',requested_business::text,true);
 snapshot_value:=pg_current_snapshot()::text;
 IF octet_length(snapshot_value)>16384 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='BUSINESS_SOURCE_LIMIT'; END IF;
 token:=encode(sha256(convert_to(jsonb_build_array('crest.business.rows/25',requested_business,pg_backend_pid(),transaction_timestamp(),snapshot_value)::text,'UTF8')),'hex');
 IF expected_snapshot IS NOT NULL AND expected_snapshot<>token THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='BUSINESS_SOURCE_SNAPSHOT_CHANGED'; END IF;
 source_oid:=to_regclass(d.source_name);
 IF d.source_name=ANY(ARRAY['crest.owner_external_evidence_order_heads','crest.owner_external_evidence_order_entries','crest.accounting_period_reopenings','crest.owner_custody_initial_reviews','crest.owner_funding_splits','crest.owner_external_alias_actions','crest.owner_external_match_actions','crest.owner_external_envelopes','crest.owner_external_evidence_revisions','crest.owner_actual_capital_returns','crest.owner_contribution_movements','crest.owner_funding_corrections','crest.owner_funding_correction_consumptions','crest.owner_contribution_lots','crest.owner_obligations','crest.financial_events','crest.owner_custody_range_movements','crest.owner_capital_return_reversals','crest.journal_lines']) AND (d.fields IS DISTINCT FROM(SELECT array_agg(a.attname::text ORDER BY a.attnum) FROM pg_attribute a WHERE a.attrelid=source_oid AND a.attnum>0 AND NOT a.attisdropped)
 OR NOT EXISTS(SELECT FROM pg_class WHERE oid=source_oid AND relkind='r' AND relowner='crest_schema_owner'::regrole AND relrowsecurity AND relforcerowsecurity))
 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_EXTERNAL_MATCH_SOURCE_SCHEMA_REQUIRED';END IF;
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
ALTER FUNCTION crest_commands.business_source_page_v25(uuid,text,text,text[],integer) OWNER TO crest_business_source_owner;
REVOKE ALL ON FUNCTION crest_commands.business_source_page_v25(uuid,text,text,text[],integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.business_source_page_v25(uuid,text,text,text[],integer) TO crest_export;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_business_source_owner;
RESET ROLE;

-- Exact finance36 audit handoff follows.
-- Source167 audited finance36 handoff; requires the actual registered167 source at recording time.
RESET ROLE;
DO $finance_handoff_base$ BEGIN
 IF (SELECT count(*) FROM supabase_migrations.schema_migrations)<>166 OR to_regprocedure('crest_commands.business_source_page_v25(uuid,text,text,text[],integer)') IS NULL OR to_regprocedure('crest_commands.record_posted_finance_export_access_v167(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,integer,text,text,text,text,integer)') IS NOT NULL THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CREST_WORKSPACE167_FINANCE_HANDOFF_BASE_REQUIRED';END IF;
END $finance_handoff_base$;
GRANT USAGE ON SCHEMA supabase_migrations TO crest_command_owner;
GRANT SELECT(version,name) ON supabase_migrations.schema_migrations TO crest_command_owner;
GRANT CREATE ON SCHEMA crest_commands TO crest_command_owner;SET LOCAL ROLE crest_command_owner;
CREATE FUNCTION crest_commands.record_posted_finance_export_access_v167(credential_hash bytea,expected_session uuid,expected_actor uuid,
 expected_issuer text,expected_subject uuid,expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,
 expected_epoch uuid,source_version integer,app_release text,observed_at text,manifest_digest text,archive_digest text,archive_bytes integer)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $handoff$
DECLARE operation uuid:=gen_random_uuid(); event uuid; scope jsonb; receipt jsonb; recorded timestamptz; observed timestamptz;
BEGIN
 IF expected_epoch IS NULL OR source_version IS NULL OR source_version<>167
   OR app_release IS NULL OR app_release!~'^[a-f0-9]{40}$' OR observed_at IS NULL
   OR observed_at!~'^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}(\.[0-9]{1,6})?\+00:00$'
   OR manifest_digest IS NULL OR manifest_digest!~'^[a-f0-9]{64}$' OR archive_digest IS NULL OR archive_digest!~'^[a-f0-9]{64}$'
   OR archive_bytes IS NULL OR archive_bytes NOT BETWEEN 1 AND 8388608 THEN
  RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CREST_POSTED_FINANCE_EXPORT_INPUT_REQUIRED';
 END IF;
 IF (SELECT count(version) FROM supabase_migrations.schema_migrations)<>167 OR NOT EXISTS(SELECT FROM supabase_migrations.schema_migrations WHERE version='20270527185000' AND name='owner_workspace') THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='CREST_POSTED_FINANCE_EXPORT_SOURCE_REQUIRED';END IF;
 observed:=observed_at::timestamptz;
 IF NOT isfinite(observed) OR observed>clock_timestamp() OR observed<=clock_timestamp()-interval '2 minutes' THEN
  RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CREST_POSTED_FINANCE_EXPORT_INPUT_REQUIRED';
 END IF;
 PERFORM crest_commands.lock_source_export_download_context($1,$2,$3,$4,$5,$6,$7,$8);
 PERFORM crest_commands.lock_source_export_authority($1,$2,$3,$4,$5,$6,$7,$8,expected_epoch);
 PERFORM set_config('crest.business_id',requested_business::text,true),set_config('crest.actor_id',expected_actor::text,true),
   set_config('crest.operation_id',operation::text,true);
 scope:=jsonb_build_object('profile','crest.posted-finance-source.v36','sourceSchemaVersion',source_version,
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
RESET ROLE;REVOKE CREATE ON SCHEMA crest_commands FROM crest_command_owner;
REVOKE ALL ON FUNCTION crest_commands.record_posted_finance_export_access_v167(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,integer,text,text,text,text,integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.record_posted_finance_export_access_v167(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,integer,text,text,text,text,integer) TO crest_web;

$crest_workspace167_payload$;
END $crest_workspace167_installer$;

-- Exact normal-runtime correction follows.
-- Normal167 dispatch correction: the outer supplier command owns internal expense cancellation.
RESET ROLE;
DO $workspace167_internal_dispatch$ BEGIN
 IF (SELECT count(*) FROM supabase_migrations.schema_migrations)<>166 OR to_regprocedure('crest_commands.record_posted_finance_export_access_v167(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,integer,text,text,text,text,integer)') IS NULL THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CREST_WORKSPACE167_RUNTIME_HANDOFF_BASE_REQUIRED';END IF;
 IF NOT EXISTS(SELECT FROM pg_proc p WHERE p.oid=to_regprocedure('crest_commands.cancel_fictional_supplier_bill_duplicate_expense(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,jsonb)') AND p.proowner='crest_finance_account_owner'::regrole AND p.prosecdef AND p.proconfig @> ARRAY['search_path=pg_catalog, pg_temp','row_security=on']) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CREST_WORKSPACE167_INTERNAL_CANCEL_SCOPE_REQUIRED';END IF;
END $workspace167_internal_dispatch$;
REVOKE EXECUTE ON FUNCTION crest_commands.cancel_fictional_supplier_bill_duplicate_expense(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,jsonb) FROM crest_finance_preview;
DO $workspace167_internal_dispatch_verified$ BEGIN
 IF has_function_privilege('crest_finance_preview','crest_commands.cancel_fictional_supplier_bill_duplicate_expense(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,jsonb)','EXECUTE') OR NOT has_function_privilege('crest_finance_account_owner','crest_commands.cancel_fictional_supplier_bill_duplicate_expense(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,jsonb)','EXECUTE') THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CREST_WORKSPACE167_INTERNAL_CANCEL_BOUNDARY_REQUIRED';END IF;
END $workspace167_internal_dispatch_verified$;

$crest_workspace167_ready_payload$; END $crest_workspace167_ready$;
