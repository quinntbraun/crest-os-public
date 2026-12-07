-- Held second fragment on registered162 + interval inventory. No normal grants.
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.owner_custody_interval_boundary_data(business uuid,channel uuid,account uuid,on_date date) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $boundary$
DECLARE book numeric;remaining numeric:=0;control numeric;origin record;used numeric;restored numeric;available numeric;lots jsonb:='[]';ranges jsonb;journal jsonb;lot_count integer:=0;range_count integer:=0;
BEGIN
 -- The registered verifier replays chronological consume/restore ranges and
 -- validates their origin, ownership, source and dated nonnegative capacity.
 PERFORM crest_private.verify_owner_custody_ranges(business);
 IF EXISTS(SELECT FROM crest.money_channel_versions v WHERE v.business_id=business AND v.account_id=account AND v.channel_id<>channel)
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_CUSTODY_INTERVAL_CONTROL_SCOPE_REQUIRED';END IF;
 SELECT coalesce(sum(CASE m.direction WHEN 'increase' THEN m.cents::numeric ELSE -m.cents::numeric END),0) INTO book
 FROM crest.owner_custody_movements m JOIN crest.financial_events e ON(e.business_id,e.id)=(m.business_id,m.event_id)
 WHERE m.business_id=business AND m.channel_id=channel AND m.account_id=account AND e.effective_on<=on_date;
 FOR origin IN SELECT l.id,l.movement_id,l.cents,e.effective_on FROM crest.owner_custody_lots l
  JOIN crest.owner_custody_movements m ON(m.business_id,m.id)=(l.business_id,l.movement_id)
  JOIN crest.financial_events e ON(e.business_id,e.id)=(m.business_id,m.event_id)
  WHERE l.business_id=business AND m.channel_id=channel AND m.account_id=account AND e.effective_on<=on_date ORDER BY l.id LIMIT 10001
 LOOP
  lot_count:=lot_count+1;IF lot_count>10000 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='OWNER_CUSTODY_INTERVAL_BOUNDARY_LIMIT';END IF;
  SELECT coalesce(sum(r.cents::numeric) FILTER(WHERE r.kind='consume'),0),coalesce(sum(r.cents::numeric) FILTER(WHERE r.kind='restore'),0),
   coalesce(jsonb_agg(to_jsonb(r)||jsonb_build_object('effectiveOn',e.effective_on) ORDER BY e.effective_on,g.commit_sequence,e.event_sequence,r.id),'[]'::jsonb)
  INTO used,restored,ranges FROM crest.owner_custody_range_movements r
  JOIN crest.financial_events e ON(e.business_id,e.id)=(r.business_id,r.event_id)
  JOIN crest.atomic_finance_groups g ON(g.business_id,g.id)=(e.business_id,e.group_id)
  WHERE(r.business_id,r.lot_id)=(business,origin.id) AND e.effective_on<=on_date;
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
 WHERE l.business_id=business AND l.account_id=account AND e.effective_on<=on_date;
 IF octet_length(lots::text)>6291456 OR octet_length(journal::text)>6291456 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='OWNER_CUSTODY_INTERVAL_BOUNDARY_LIMIT';END IF;
 RETURN jsonb_build_object('on',on_date,'bookCents',book::text,'remainingLotCents',remaining::text,'controlBalanceCents',control::text,'lotCount',lot_count,'rangeCount',range_count,
  'lotSourceSha256',encode(sha256(convert_to(lots::text,'UTF8')),'hex'),'journalSourceSha256',encode(sha256(convert_to(journal::text,'UTF8')),'hex'),
  'lotsAndControlTie',book>=0 AND book=remaining AND book=control,'currentRangeHistoryVerified',true);
END $boundary$;
REVOKE ALL ON FUNCTION crest_private.owner_custody_interval_boundary_data(uuid,uuid,uuid,date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.owner_custody_interval_boundary_data(uuid,uuid,uuid,date) TO crest_finance_account_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.read_fictional_owner_custody_interval_boundary_inventory(
 credential_hash bytea,expected_session uuid,expected_actor uuid,expected_issuer text,expected_subject uuid,expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,
 requested_channel uuid,from_exclusive date,through_on date
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $read$
DECLARE result jsonb;start_boundary jsonb;end_boundary jsonb;
BEGIN
 IF requested_channel IS NULL OR from_exclusive IS NULL OR through_on IS NULL OR from_exclusive>=through_on OR from_exclusive<DATE '0001-01-01' OR through_on>DATE '9999-12-31' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_CUSTODY_INTERVAL_WINDOW_REQUIRED';END IF;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);PERFORM set_config('crest.business_id',requested_business::text,true);
 PERFORM id FROM crest_private.finance_controls WHERE business_id=requested_business FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='FINANCE_ACCOUNT_SETUP_REQUIRED';END IF;
 result:=crest_private.owner_custody_interval_inventory_data(requested_business,requested_channel,from_exclusive,through_on);
 start_boundary:=crest_private.owner_custody_interval_boundary_data(requested_business,requested_channel,(result->>'accountId')::uuid,from_exclusive);
 end_boundary:=crest_private.owner_custody_interval_boundary_data(requested_business,requested_channel,(result->>'accountId')::uuid,through_on);
 result:=(result-'sourceInventorySha256')||jsonb_build_object('schemaVersion',2,'boundaries',jsonb_build_object('start',start_boundary,'end',end_boundary));
 IF octet_length(result::text)>6291456 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='OWNER_CUSTODY_INTERVAL_SOURCE_LIMIT';END IF;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 RETURN result||jsonb_build_object('sourceInventorySha256',encode(sha256(convert_to(result::text,'UTF8')),'hex'));
END $read$;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_owner_custody_interval_boundary_inventory(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,date,date) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
