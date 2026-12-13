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
