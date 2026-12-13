-- Registered163 source-only owner-reference/custody release. No owner install authority.
-- Original held fragments remain byte-for-byte unchanged.

-- BEGIN planning/proposals/owner_custody_interval163_inventory.sql
-- Held on registered162. Read-only construction; no normal runtime grant.
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.owner_custody_interval_inventory_data(business uuid,channel uuid,from_exclusive date,through_on date) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $inventory$
DECLARE version crest.money_channel_versions;selected record;movement jsonb;items jsonb:='[]';receipts jsonb:='[]';envelopes jsonb:='[]';splits jsonb:='[]';latest crest.owner_external_evidence_revisions;active crest.owner_external_match_actions;
 finance_sequence bigint;matching_sequence bigint;evidence_sequence bigint;counted integer:=0;start_book numeric;end_book numeric;result jsonb;
BEGIN
 SELECT * INTO STRICT version FROM crest.money_channel_versions v WHERE v.business_id=business AND v.channel_id=channel ORDER BY v.version DESC LIMIT 1;
 IF version.ownership_scope<>'mixed_personal' OR version.owner_actor_id IS NULL OR version.account_id IS NULL
  OR EXISTS(SELECT FROM crest.money_channel_versions v WHERE v.business_id=business AND v.channel_id=channel AND(v.ownership_scope,v.owner_actor_id,v.account_id) IS DISTINCT FROM(version.ownership_scope,version.owner_actor_id,version.account_id))
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_CUSTODY_INTERVAL_CHANNEL_REVIEW_REQUIRED';END IF;
 SELECT coalesce(max(commit_sequence),0) INTO finance_sequence FROM crest.atomic_finance_groups g WHERE g.business_id=business;
 SELECT coalesce(max(sequence),0) INTO matching_sequence FROM crest.owner_external_match_actions a WHERE a.business_id=business;
 SELECT coalesce(max(sequence),0) INTO evidence_sequence FROM crest.owner_external_evidence_revisions r WHERE r.business_id=business;
 -- Include the complete retained channel history, including later book dates.
 -- Boundary timing must not disappear merely because its book date is outside
 -- the requested interval. Capacity overflow refuses; it never truncates.
 FOR selected IN SELECT m.*,e.effective_on,e.template,g.commit_sequence FROM crest.owner_custody_movements m
  JOIN crest.financial_events e ON(e.business_id,e.id)=(m.business_id,m.event_id)
  JOIN crest.atomic_finance_groups g ON(g.business_id,g.id)=(e.business_id,e.group_id)
  WHERE m.business_id=business AND m.channel_id=channel ORDER BY e.effective_on,g.commit_sequence,m.id LIMIT 10001
 LOOP
  counted:=counted+1;IF counted>10000 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='OWNER_CUSTODY_INTERVAL_SOURCE_LIMIT';END IF;
  movement:=jsonb_build_object('id',selected.id,'eventId',selected.event_id,'channelVersionId',selected.channel_version_id,'ownerId',selected.owner_actor_id,'accountId',selected.account_id,'effectiveOn',selected.effective_on,
   'financeSequence',selected.commit_sequence::text,'template',selected.template,'direction',selected.direction,'cause',selected.cause,'flow',selected.flow,'cents',selected.cents::text,'evidenceId',selected.evidence_id);
  items:=items||jsonb_build_array(movement||jsonb_build_object('sourceSha256',encode(sha256(convert_to(movement::text,'UTF8')),'hex')));
 END LOOP;
 SELECT coalesce(sum(CASE m.direction WHEN 'increase' THEN m.cents::numeric ELSE -m.cents::numeric END) FILTER(WHERE e.effective_on<=from_exclusive),0),
  coalesce(sum(CASE m.direction WHEN 'increase' THEN m.cents::numeric ELSE -m.cents::numeric END) FILTER(WHERE e.effective_on<=through_on),0)
 INTO start_book,end_book FROM crest.owner_custody_movements m JOIN crest.financial_events e ON(e.business_id,e.id)=(m.business_id,m.event_id) WHERE m.business_id=business AND m.channel_id=channel;
 FOR selected IN SELECT p.id,p.gross_cents,p.actual_on,e.id AS event_id,f.cents AS fee_cents,f.net_cents,f.zero_net_evidence_id,
  coalesce((SELECT jsonb_agg(jsonb_build_object('id',fc.id,'cents',fc.cents::text,'expectedRemainingCents',fc.expected_remaining_cents::text,'sourceSha256',fc.source_sha256) ORDER BY fc.id)
   FROM crest.fee_components fc WHERE(fc.business_id,fc.event_id)=(e.business_id,e.id) AND fc.mode='embedded'),'[]'::jsonb) AS fee_components
  FROM crest.payments p JOIN crest.receipt_embedded_fees f ON(f.business_id,f.payment_id)=(p.business_id,p.id)
  JOIN crest.financial_events e ON(e.business_id,e.payment_id)=(p.business_id,p.id) AND e.template='P03'
  JOIN crest.money_channel_versions v ON(v.business_id,v.id)=(p.business_id,p.channel_version_id)
  WHERE p.business_id=business AND v.channel_id=channel ORDER BY p.actual_on,p.id LIMIT 10001
 LOOP
  IF jsonb_array_length(receipts)>=10000 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='OWNER_CUSTODY_INTERVAL_SOURCE_LIMIT';END IF;
  receipts:=receipts||jsonb_build_array(jsonb_build_object('paymentId',selected.id,'eventId',selected.event_id,'effectiveOn',selected.actual_on,'grossCents',selected.gross_cents::text,'feeCents',selected.fee_cents::text,'netCents',selected.net_cents::text,'zeroNetEvidenceId',selected.zero_net_evidence_id,'feeComponents',selected.fee_components));
 END LOOP;
 FOR selected IN SELECT f.id,f.event_id,f.owner_actor_id,f.custody_cents,f.personal_cents,f.personal_kind,f.posted_expense_id,f.money_account_fee_id FROM crest.owner_funding_splits f
  JOIN crest.financial_events e ON(e.business_id,e.id)=(f.business_id,f.event_id)
  LEFT JOIN crest.posted_expenses p ON(p.business_id,p.id)=(f.business_id,f.posted_expense_id)
  LEFT JOIN crest.money_account_fees fee ON(fee.business_id,fee.id)=(f.business_id,f.money_account_fee_id)
  JOIN crest.money_channel_versions v ON(v.business_id,v.id)=(f.business_id,coalesce(p.channel_version_id,fee.channel_version_id))
  WHERE f.business_id=business AND v.channel_id=channel ORDER BY f.id LIMIT 10001
 LOOP
  IF jsonb_array_length(splits)>=10000 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='OWNER_CUSTODY_INTERVAL_SOURCE_LIMIT';END IF;
  splits:=splits||jsonb_build_array(jsonb_build_object('id',selected.id,'eventId',selected.event_id,'ownerId',selected.owner_actor_id,'custodyCents',selected.custody_cents::text,'personalCents',selected.personal_cents::text,'personalKind',selected.personal_kind,'expenseId',selected.posted_expense_id,'feeId',selected.money_account_fee_id));
 END LOOP;
 FOR selected IN SELECT r.id FROM crest.owner_external_envelopes r WHERE r.business_id=business AND r.channel_id=channel ORDER BY r.id LIMIT 1001 LOOP
  IF jsonb_array_length(envelopes)>=1000 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='OWNER_CUSTODY_INTERVAL_SOURCE_LIMIT';END IF;
  SELECT * INTO STRICT latest FROM crest.owner_external_evidence_revisions r WHERE r.business_id=business AND r.envelope_id=selected.id ORDER BY r.sequence DESC LIMIT 1;
  IF(SELECT count(*) FROM crest.owner_external_match_actions a WHERE a.business_id=business AND a.envelope_id=selected.id AND a.action_kind='match' AND NOT EXISTS(SELECT FROM crest.owner_external_match_actions released WHERE(released.business_id,released.target_match_id)=(a.business_id,a.id)))>1
   THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_CUSTODY_INTERVAL_MATCH_REVIEW_REQUIRED';END IF;
  SELECT * INTO active FROM crest.owner_external_match_actions a WHERE a.business_id=business AND a.envelope_id=selected.id AND a.action_kind='match' AND NOT EXISTS(SELECT FROM crest.owner_external_match_actions released WHERE(released.business_id,released.target_match_id)=(a.business_id,a.id));
  envelopes:=envelopes||jsonb_build_array(jsonb_build_object('envelopeId',selected.id,'snapshot',crest_private.owner_external_evidence_snapshot(business,latest.id),
   'activeMatch',CASE WHEN active.id IS NULL THEN NULL ELSE crest_private.owner_external_match_action_receipt(business,active.id) END,
   'revisionMatchState',CASE WHEN active.id IS NULL THEN 'unmatched' WHEN active.revision_id=latest.id THEN 'active' ELSE 'stale' END));
 END LOOP;
 result:=jsonb_build_object('schemaVersion',1,'purpose','owner.custody.interval.inventory','businessId',business,'channelId',channel,'ownerId',version.owner_actor_id,'accountId',version.account_id,
  'fromExclusiveOn',from_exclusive,'throughOn',through_on,'financeSequence',finance_sequence::text,'evidenceSequence',evidence_sequence::text,'matchingSequence',matching_sequence::text,
  'startBookCents',start_book::text,'endBookCents',end_book::text,'movements',items,'embeddedReceipts',receipts,'fundingSplits',splits,'envelopes',envelopes,
  'sourceInventoryRead',true,'sourceCompletenessVerified',false,'externalCoverageVerified',false,'closeAuthorized',false);
 IF octet_length(result::text)>6291456 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='OWNER_CUSTODY_INTERVAL_SOURCE_LIMIT';END IF;
 RETURN result||jsonb_build_object('sourceInventorySha256',encode(sha256(convert_to(result::text,'UTF8')),'hex'));
END $inventory$;
REVOKE ALL ON FUNCTION crest_private.owner_custody_interval_inventory_data(uuid,uuid,date,date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.owner_custody_interval_inventory_data(uuid,uuid,date,date) TO crest_finance_account_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.read_fictional_owner_custody_interval_inventory(
 credential_hash bytea,expected_session uuid,expected_actor uuid,expected_issuer text,expected_subject uuid,expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,
 requested_channel uuid,from_exclusive date,through_on date
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $read$
DECLARE result jsonb;
BEGIN
 IF requested_channel IS NULL OR from_exclusive IS NULL OR through_on IS NULL OR from_exclusive>=through_on OR from_exclusive<DATE '0001-01-01' OR through_on>DATE '9999-12-31' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_CUSTODY_INTERVAL_WINDOW_REQUIRED';END IF;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);PERFORM set_config('crest.business_id',requested_business::text,true);
 PERFORM id FROM crest_private.finance_controls WHERE business_id=requested_business FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='FINANCE_ACCOUNT_SETUP_REQUIRED';END IF;
 result:=crest_private.owner_custody_interval_inventory_data(requested_business,requested_channel,from_exclusive,through_on);
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 RETURN result;
END $read$;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_owner_custody_interval_inventory(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,date,date) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;

-- END planning/proposals/owner_custody_interval163_inventory.sql

-- BEGIN planning/proposals/owner_custody_interval163_boundaries.sql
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

-- END planning/proposals/owner_custody_interval163_boundaries.sql

-- BEGIN planning/proposals/owner_custody_interval163_matching.sql
-- Held third fragment. Preserve prior readers; no normal runtime permission.
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.owner_custody_interval_matching_inventory_data(business uuid,channel uuid,from_exclusive date,through_on date) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $matching$
DECLARE result jsonb;item jsonb;envelopes jsonb:='[]';receipt jsonb;slice jsonb;source jsonb;claims jsonb;parts jsonb;corrected int8multirange;overlap int8range;affected numeric;total numeric;start_at bigint;stop_at bigint;
BEGIN
 result:=crest_private.owner_custody_interval_inventory_data(business,channel,from_exclusive,through_on)-'sourceInventorySha256';
 result:=result||jsonb_build_object('schemaVersion',3,'boundaries',jsonb_build_object(
  'start',crest_private.owner_custody_interval_boundary_data(business,channel,(result->>'accountId')::uuid,from_exclusive),
  'end',crest_private.owner_custody_interval_boundary_data(business,channel,(result->>'accountId')::uuid,through_on)));
 FOR item IN SELECT value FROM jsonb_array_elements(result->'envelopes') LOOP
  receipt:=item->'activeMatch';claims:='[]';total:=0;
  IF receipt<>'null'::jsonb THEN
   FOR slice IN SELECT value FROM jsonb_array_elements(receipt->'body'->'slices') LOOP
    source:=crest_private.owner_external_match_component(business,slice->>'componentKind',(slice->>'componentId')::uuid);
    IF(source->>'channelId',source->>'ownerId',source->>'accountId') IS DISTINCT FROM(channel::text,result->>'ownerId',result->>'accountId')
     THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_CUSTODY_INTERVAL_MATCH_SCOPE_REQUIRED';END IF;
    start_at:=(slice->>'componentOffsetCents')::bigint;stop_at:=((slice->>'componentOffsetCents')::numeric+(slice->>'cents')::numeric)::bigint;
    corrected:='{}'::int8multirange;affected:=0;parts:='[]';
    IF slice->>'componentKind'='custody_movement' THEN corrected:=crest_private.owner_external_match_corrected_ranges(business,(slice->>'componentId')::uuid,NULL);END IF;
    FOR overlap IN SELECT selected*int8range(start_at,stop_at,'[)') FROM unnest(corrected) selected WHERE selected&&int8range(start_at,stop_at,'[)') ORDER BY lower(selected) LOOP
     affected:=affected+upper(overlap)::numeric-lower(overlap)::numeric;
     parts:=parts||jsonb_build_array(jsonb_build_object('offsetCents',lower(overlap)::text,'cents',(upper(overlap)::numeric-lower(overlap)::numeric)::text));
    END LOOP;
    total:=total+affected;
    claims:=claims||jsonb_build_array(jsonb_build_object('componentKind',slice->>'componentKind','componentId',slice->>'componentId','componentOffsetCents',start_at::text,'cents',slice->>'cents',
     'currentSourceSha256',encode(sha256(convert_to(source::text,'UTF8')),'hex'),'affectedCents',affected::text,'affectedRanges',parts));
   END LOOP;
  END IF;
  envelopes:=envelopes||jsonb_build_array(item||jsonb_build_object('correctionAffectedMatch',total>0,'affectedCents',total::text,'claims',claims,
   'matchingState',CASE WHEN receipt='null'::jsonb THEN 'unmatched' WHEN total>0 THEN 'source_changed' WHEN item->>'revisionMatchState'='stale' THEN 'stale' ELSE 'active' END));
 END LOOP;
 result:=result||jsonb_build_object('envelopes',envelopes);
 IF octet_length(result::text)>6291456 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='OWNER_CUSTODY_INTERVAL_SOURCE_LIMIT';END IF;
 RETURN result||jsonb_build_object('sourceInventorySha256',encode(sha256(convert_to(result::text,'UTF8')),'hex'));
END $matching$;
REVOKE ALL ON FUNCTION crest_private.owner_custody_interval_matching_inventory_data(uuid,uuid,date,date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.owner_custody_interval_matching_inventory_data(uuid,uuid,date,date) TO crest_finance_account_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.read_fictional_owner_custody_interval_matching_inventory(
 credential_hash bytea,expected_session uuid,expected_actor uuid,expected_issuer text,expected_subject uuid,expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,
 requested_channel uuid,from_exclusive date,through_on date
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $read$
DECLARE result jsonb;
BEGIN
 IF requested_channel IS NULL OR from_exclusive IS NULL OR through_on IS NULL OR from_exclusive>=through_on OR from_exclusive<DATE '0001-01-01' OR through_on>DATE '9999-12-31' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_CUSTODY_INTERVAL_WINDOW_REQUIRED';END IF;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);PERFORM set_config('crest.business_id',requested_business::text,true);
 PERFORM id FROM crest_private.finance_controls WHERE business_id=requested_business FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='FINANCE_ACCOUNT_SETUP_REQUIRED';END IF;
 result:=crest_private.owner_custody_interval_matching_inventory_data(requested_business,requested_channel,from_exclusive,through_on);
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 RETURN result;
END $read$;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_owner_custody_interval_matching_inventory(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,date,date) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;

-- END planning/proposals/owner_custody_interval163_matching.sql

-- BEGIN planning/proposals/owner_custody_interval163_opening.sql
-- Held163 approved opening anchor. Earlier inventory versions stay unchanged.
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.owner_custody_interval_opening_inventory_data(business uuid,channel uuid,from_exclusive date,through_on date) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $opening$
DECLARE result jsonb;anchor record;selected crest.money_channel_versions;review jsonb;funding record;bridge jsonb:='[]';
BEGIN
 result:=crest_private.owner_custody_interval_matching_inventory_data(business,channel,from_exclusive,through_on)-'sourceInventorySha256';
 PERFORM crest_private.verify_owner_custody_sources(business);
 SELECT c.id,c.approval_id,c.event_id,c.cutover_on,c.time_zone,a.source_material_sha256,a.plan_sha256,a.plan INTO STRICT anchor
 FROM crest.opening_cutovers c JOIN crest.opening_journal_approvals a ON(a.business_id,a.id)=(c.business_id,c.approval_id)
 WHERE c.business_id=business AND c.cutover_on<=from_exclusive;
 SELECT * INTO STRICT selected FROM crest.money_channel_versions v WHERE v.business_id=business AND v.channel_id=channel AND v.effective_from<=from_exclusive ORDER BY v.effective_from DESC,v.version DESC LIMIT 1;
 SELECT value INTO review FROM jsonb_array_elements(anchor.plan->'basis'->'reviews') WHERE value->>'accountId'=result->>'accountId';
 IF NOT crest_private.opening_channel_approved(selected,from_exclusive,anchor.time_zone) OR review IS NULL OR review->>'state' NOT IN('verified','verified_zero')
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_CUSTODY_INTERVAL_OPENING_REQUIRED';END IF;
 FOR funding IN SELECT f.*,e.effective_on,coalesce(p.gross_cents,fee.cents) AS source_cents,
  encode(sha256(convert_to(jsonb_build_object('funding',to_jsonb(f),'event',to_jsonb(e),'expense',to_jsonb(p),'fee',to_jsonb(fee))::text,'UTF8')),'hex') AS source_sha
 FROM crest.owner_funding_splits f JOIN crest.financial_events e ON(e.business_id,e.id)=(f.business_id,f.event_id)
 LEFT JOIN crest.posted_expenses p ON(p.business_id,p.id)=(f.business_id,f.posted_expense_id)
 LEFT JOIN crest.money_account_fees fee ON(fee.business_id,fee.id)=(f.business_id,f.money_account_fee_id)
 WHERE f.business_id=business AND EXISTS(SELECT FROM jsonb_array_elements(result->'fundingSplits') row WHERE row->>'id'=f.id::text) ORDER BY f.id
 LOOP
  IF funding.source_cents IS NULL OR funding.source_cents::numeric<>funding.custody_cents::numeric+funding.personal_cents::numeric
  THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_CUSTODY_INTERVAL_FUNDING_REQUIRED';END IF;
  IF funding.money_account_fee_id IS NULL THEN PERFORM crest_private.verify_mixed_owner_expense(business,funding.event_id);
  ELSE PERFORM crest_private.verify_owner_mixed_money_account_fee_history(business,funding.event_id);END IF;
  bridge:=bridge||jsonb_build_array(jsonb_build_object('id',funding.id,'eventId',funding.event_id,'sourceId',coalesce(funding.posted_expense_id,funding.money_account_fee_id),
   'sourceKind',CASE WHEN funding.money_account_fee_id IS NULL THEN 'expense' ELSE 'fee' END,'effectiveOn',funding.effective_on,'sourceTotalCents',funding.source_cents::text,
   'custodyCents',funding.custody_cents::text,'personalCents',funding.personal_cents::text,'personalKind',funding.personal_kind,'sourceSha256',funding.source_sha));
 END LOOP;
 IF jsonb_array_length(bridge)<>jsonb_array_length(result->'fundingSplits') THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_CUSTODY_INTERVAL_FUNDING_REQUIRED';END IF;
 result:=result||jsonb_build_object('schemaVersion',4,'openingBasis',jsonb_build_object('kind','approved_opening','id',anchor.id,'approvalId',anchor.approval_id,'eventId',anchor.event_id,
  'on',anchor.cutover_on,'accountId',selected.account_id,'channelId',selected.channel_id,'ownerId',selected.owner_actor_id,'sourceSha256',anchor.source_material_sha256,'planSha256',anchor.plan_sha256,'reviewState',review->>'state'),
  'retainedMovementCount',jsonb_array_length(result->'movements'),'registeredCustodySourcesVerified',true,'fundingBridge',bridge,'fundingBridgeVerified',true);
 IF octet_length(result::text)>6291456 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='OWNER_CUSTODY_INTERVAL_SOURCE_LIMIT';END IF;
 RETURN result||jsonb_build_object('sourceInventorySha256',encode(sha256(convert_to(result::text,'UTF8')),'hex'));
END $opening$;
REVOKE ALL ON FUNCTION crest_private.owner_custody_interval_opening_inventory_data(uuid,uuid,date,date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.owner_custody_interval_opening_inventory_data(uuid,uuid,date,date) TO crest_finance_account_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.read_fictional_owner_custody_interval_opening_inventory(
 credential_hash bytea,expected_session uuid,expected_actor uuid,expected_issuer text,expected_subject uuid,expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,
 requested_channel uuid,from_exclusive date,through_on date
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $read$
DECLARE result jsonb;
BEGIN
 IF requested_channel IS NULL OR from_exclusive IS NULL OR through_on IS NULL OR from_exclusive>=through_on OR from_exclusive<DATE '0001-01-01' OR through_on>DATE '9999-12-31' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_CUSTODY_INTERVAL_WINDOW_REQUIRED';END IF;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);PERFORM set_config('crest.business_id',requested_business::text,true);
 PERFORM id FROM crest_private.finance_controls WHERE business_id=requested_business FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='FINANCE_ACCOUNT_SETUP_REQUIRED';END IF;
 result:=crest_private.owner_custody_interval_opening_inventory_data(requested_business,requested_channel,from_exclusive,through_on);
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 RETURN result;
END $read$;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_owner_custody_interval_opening_inventory(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,date,date) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;

-- END planning/proposals/owner_custody_interval163_opening.sql

-- BEGIN planning/proposals/owner_custody_receipt163_plain_options.sql
-- Held163 cash/no-fee custody receipt choices; registered migrations stay unchanged.
RESET ROLE;
DO $pin$
DECLARE routine oid:=to_regprocedure('crest_commands.record_direct_fictional_custody_receipt(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,uuid,bigint,date,bigint,text,text,jsonb,jsonb,uuid,jsonb)');
BEGIN
 IF routine IS NULL OR NOT EXISTS(SELECT FROM pg_proc p WHERE p.oid=routine AND p.proowner='crest_finance_account_owner'::regrole AND p.prosecdef AND p.prokind='f'
  AND p.proconfig @> ARRAY['search_path=pg_catalog, pg_temp','row_security=on'] AND cardinality(p.proconfig)=2
  AND encode(sha256(convert_to(replace(p.prosrc,E'\r\n',E'\n'),'UTF8')),'hex')='d4103ee4d7933a31ca93a598d214f47edfd3e01c08f98683c3f5bdb9b7e61d9d')
 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='CUSTODY_RECEIPT_RUNTIME_BASELINE_REQUIRED';END IF;
 IF(SELECT count(*) FROM supabase_migrations.schema_migrations)<>162 OR NOT EXISTS(SELECT FROM supabase_migrations.schema_migrations WHERE version='20270522185000' AND name='fee_original_current')
 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='CUSTODY_RECEIPT_RUNTIME_BASELINE_REQUIRED';END IF;
END $pin$;

GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.owner_custody_receipt_plain_channels(business uuid,on_date date,zone text) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $channels$
DECLARE selected record;result jsonb:='[]';
BEGIN
 FOR selected IN SELECT v.* FROM(
  SELECT DISTINCT ON(c.channel_id)c.* FROM crest.money_channel_versions c WHERE c.business_id=business AND c.effective_from<=on_date ORDER BY c.channel_id,c.effective_from DESC,c.version DESC
 )v WHERE v.id=crest_private.owner_custody_receipt_channel(business,v.channel_id,on_date,zone)
 ORDER BY v.channel_id LIMIT 181 LOOP
  IF jsonb_array_length(result)>=180 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='CUSTODY_RECEIPT_OPTIONS_LIMIT';END IF;
  result:=result||jsonb_build_array(jsonb_build_object('channelId',selected.channel_id,'channelVersionId',selected.id,'version',selected.version::text,'accountId',selected.account_id,'label',selected.label,'kind',selected.kind));
 END LOOP;
 RETURN result;
END $channels$;
REVOKE ALL ON FUNCTION crest_private.owner_custody_receipt_plain_channels(uuid,date,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.owner_custody_receipt_plain_channels(uuid,date,text) TO crest_finance_account_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.read_fictional_owner_custody_receipt_options(
 credential_hash bytea,expected_session uuid,expected_actor uuid,expected_issuer text,expected_subject uuid,expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,
 requested_customer uuid,requested_date date
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $options$
DECLARE core jsonb;zone text;channels jsonb;
BEGIN
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);PERFORM set_config('crest.business_id',requested_business::text,true);
 PERFORM id FROM crest_private.finance_controls WHERE business_id=requested_business FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='FINANCE_ACCOUNT_SETUP_REQUIRED';END IF;
 core:=crest_commands.read_direct_fictional_receipt_funds_options($1,$2,$3,$4,$5,$6,$7,$8,$9,$10);
 IF core->>'state'='absent' THEN RETURN core;END IF;
 zone:=crest_commands.read_fictional_money_account_fee_options($1,$2,$3,$4,$5,$6,$7,$8,(core->>'actualOn')::date)->>'timeZone';
 channels:=crest_private.owner_custody_receipt_plain_channels(requested_business,(core->>'actualOn')::date,zone);
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 RETURN core||jsonb_build_object('channels',channels);
END $options$;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_owner_custody_receipt_options(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.read_fictional_owner_custody_receipt_options(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,date) TO crest_finance_preview;
REVOKE ALL ON FUNCTION crest_commands.record_direct_fictional_custody_receipt(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,uuid,bigint,date,bigint,text,text,jsonb,jsonb,uuid,jsonb) FROM PUBLIC,crest_web,crest_export,crest_backup_reader;
GRANT EXECUTE ON FUNCTION crest_commands.record_direct_fictional_custody_receipt(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,uuid,bigint,date,bigint,text,text,jsonb,jsonb,uuid,jsonb) TO crest_finance_preview;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;

-- END planning/proposals/owner_custody_receipt163_plain_options.sql

-- BEGIN planning/proposals/owner_custody_receipt163_cash_guard.sql
-- Held163 explicit refusal for provider identities on physical cash.
-- Cash channel identity has no provider; never manufacture one or acknowledge a write.
RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
DO $guard$
DECLARE routine oid:=to_regprocedure('crest_commands.record_direct_fictional_custody_receipt(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,uuid,bigint,date,bigint,text,text,jsonb,jsonb,uuid,jsonb)');definition text;needle text:=' IF external_identity IS NOT NULL AND EXISTS(SELECT FROM crest.external_money_evidence ev';
BEGIN
 IF routine IS NULL OR NOT EXISTS(SELECT FROM pg_proc p WHERE p.oid=routine AND p.proowner='crest_finance_account_owner'::regrole AND p.prosecdef
  AND encode(sha256(convert_to(replace(p.prosrc,E'\r\n',E'\n'),'UTF8')),'hex')='d4103ee4d7933a31ca93a598d214f47edfd3e01c08f98683c3f5bdb9b7e61d9d')
 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='CUSTODY_RECEIPT_RUNTIME_BASELINE_REQUIRED';END IF;
 definition:=replace(pg_get_functiondef(routine),E'\r\n',E'\n');
 IF strpos(definition,needle)=0 OR strpos(substr(definition,strpos(definition,needle)+length(needle)),needle)>0
 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='CUSTODY_RECEIPT_RUNTIME_BASELINE_REQUIRED';END IF;
 EXECUTE replace(definition,needle,E' IF channel.kind=\'cash\' AND external_identity IS NOT NULL THEN\n  RAISE EXCEPTION USING ERRCODE=\'22023\',MESSAGE=\'DIRECT_RECEIPT_INPUT_REQUIRED\';\n END IF;\n'||needle);
END $guard$;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;

-- END planning/proposals/owner_custody_receipt163_cash_guard.sql

-- BEGIN planning/proposals/owner_custody_receipt163_options.sql
-- Held163 fee-bearing custody receipt choices. No bank/cash ownership fallback.
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.owner_custody_receipt_fee_channels(business uuid,on_date date,zone text) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $channels$
DECLARE selected record;result jsonb:='[]';
BEGIN
 FOR selected IN SELECT v.*,a.code AS account_code FROM(
  SELECT DISTINCT ON(c.channel_id)c.* FROM crest.money_channel_versions c WHERE c.business_id=business AND c.effective_from<=on_date ORDER BY c.channel_id,c.effective_from DESC,c.version DESC
 )v JOIN crest.accounts a ON(a.business_id,a.id)=(v.business_id,v.account_id)
 WHERE v.kind IN('bank','wallet') AND v.ownership_scope='mixed_personal' AND v.id=crest_private.owner_custody_receipt_channel(business,v.channel_id,on_date,zone)
 ORDER BY v.channel_id LIMIT 181 LOOP
  IF jsonb_array_length(result)>=180 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='CUSTODY_RECEIPT_OPTIONS_LIMIT';END IF;
  result:=result||jsonb_build_array(jsonb_build_object('channelId',selected.channel_id,'channelVersionId',selected.id,'version',selected.version::text,'accountId',selected.account_id,'label',selected.label,'kind',selected.kind,
   'ownerId',selected.owner_actor_id,'providerNamespace',selected.provider_namespace,'maskedSuffix',selected.masked_suffix,'accountCode',selected.account_code));
 END LOOP;
 RETURN result;
END $channels$;
REVOKE ALL ON FUNCTION crest_private.owner_custody_receipt_fee_channels(uuid,date,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.owner_custody_receipt_fee_channels(uuid,date,text) TO crest_finance_account_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.read_fictional_owner_custody_receipt_fee_options(
 credential_hash bytea,expected_session uuid,expected_actor uuid,expected_issuer text,expected_subject uuid,expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,
 requested_customer uuid,requested_date date
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $options$
DECLARE core jsonb;meta jsonb;channels jsonb;plain jsonb;
BEGIN
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);PERFORM set_config('crest.business_id',requested_business::text,true);
 PERFORM id FROM crest_private.finance_controls WHERE business_id=requested_business FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='FINANCE_ACCOUNT_SETUP_REQUIRED';END IF;
 core:=crest_commands.read_direct_fictional_receipt_funds_options($1,$2,$3,$4,$5,$6,$7,$8,$9,$10);
 IF core->>'state'='absent' THEN RETURN core;END IF;
 meta:=crest_commands.read_fictional_money_account_fee_options($1,$2,$3,$4,$5,$6,$7,$8,(core->>'actualOn')::date);
 channels:=crest_private.owner_custody_receipt_fee_channels(requested_business,(core->>'actualOn')::date,meta->>'timeZone');
 SELECT coalesce(jsonb_agg(value-'ownerId'-'providerNamespace'-'maskedSuffix'-'accountCode' ORDER BY value->>'channelId'),'[]'::jsonb) INTO plain FROM jsonb_array_elements(channels);
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 RETURN jsonb_build_object('schemaVersion',1,'purpose','owner.custody.receipt.fee.options','state','ready','businessId',requested_business,'customerId',requested_customer,
  'actualOn',core->>'actualOn','core',core||jsonb_build_object('channels',plain),'feeOptions',meta||jsonb_build_object('channels','[]'::jsonb),'channels',channels,'completeBooks',false);
END $options$;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_owner_custody_receipt_fee_options(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.read_fictional_owner_custody_receipt_fee_options(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,date) TO crest_finance_preview;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;

-- END planning/proposals/owner_custody_receipt163_options.sql

-- BEGIN planning/proposals/owner_custody_receipt163_runtime.sql
-- Held163 receipt runtime admission. No root registration or application route.
-- Bind only the exact registered151 body; later migrations preserve this routine.
RESET ROLE;
DO $pin$
DECLARE routine oid:=to_regprocedure('crest_commands.record_direct_fictional_custody_receipt_with_fee(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,uuid,bigint,date,bigint,text,text,jsonb,jsonb,uuid,jsonb,jsonb)');
BEGIN
 IF routine IS NULL OR NOT EXISTS(SELECT FROM pg_proc p WHERE p.oid=routine AND p.proowner='crest_finance_account_owner'::regrole AND p.prosecdef AND p.prokind='f'
  AND p.proconfig @> ARRAY['search_path=pg_catalog, pg_temp','row_security=on'] AND cardinality(p.proconfig)=2
  AND encode(sha256(convert_to(replace(p.prosrc,E'\r\n',E'\n'),'UTF8')),'hex')='46a9957d6da7871796d910770db203e056f9a2e4a7d2f0ce005c873733424c3e')
 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='CUSTODY_RECEIPT_RUNTIME_BASELINE_REQUIRED';END IF;
 IF(SELECT count(*) FROM supabase_migrations.schema_migrations)<>162 OR NOT EXISTS(SELECT FROM supabase_migrations.schema_migrations WHERE version='20270522185000' AND name='fee_original_current')
 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='CUSTODY_RECEIPT_RUNTIME_BASELINE_REQUIRED';END IF;
END $pin$;
SET LOCAL ROLE crest_finance_account_owner;
REVOKE ALL ON FUNCTION crest_commands.record_direct_fictional_custody_receipt_with_fee(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,uuid,bigint,date,bigint,text,text,jsonb,jsonb,uuid,jsonb,jsonb) FROM PUBLIC,crest_web,crest_export,crest_backup_reader;
GRANT EXECUTE ON FUNCTION crest_commands.record_direct_fictional_custody_receipt_with_fee(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,uuid,bigint,date,bigint,text,text,jsonb,jsonb,uuid,jsonb,jsonb) TO crest_finance_preview;
RESET ROLE;

-- END planning/proposals/owner_custody_receipt163_runtime.sql

-- BEGIN planning/proposals/owner_external_alias163.sql
-- Held163 original-bound alias actions. Not registered or normally executable.
RESET ROLE;
DO $baseline$ BEGIN
 IF (SELECT count(*) FROM supabase_migrations.schema_migrations)<>162 OR NOT EXISTS(SELECT FROM supabase_migrations.schema_migrations WHERE version='20270522185000' AND name='fee_original_current')
 OR to_regclass('crest.owner_external_alias_actions') IS NOT NULL THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_EXTERNAL_ALIAS_BASELINE_REQUIRED';END IF;
END $baseline$;
SET LOCAL ROLE crest_schema_owner;
CREATE TABLE crest.owner_external_alias_actions(
 id uuid PRIMARY KEY,business_id uuid NOT NULL REFERENCES crest.businesses(id),sequence bigint NOT NULL CHECK(sequence>0),
 action_kind text NOT NULL CHECK(action_kind IN('link','release')),alias_envelope_id uuid NOT NULL,alias_revision_id uuid NOT NULL,
 canonical_envelope_id uuid NOT NULL,canonical_revision_id uuid NOT NULL,target_link_id uuid,body jsonb NOT NULL,
 operation_id uuid NOT NULL,recovery_epoch uuid NOT NULL,created_by uuid NOT NULL,created_at timestamptz NOT NULL DEFAULT clock_timestamp() CHECK(isfinite(created_at)),
 UNIQUE(business_id,id),UNIQUE(business_id,sequence),UNIQUE(business_id,operation_id),
 CHECK(alias_envelope_id<>canonical_envelope_id),CHECK(alias_revision_id<>canonical_revision_id),CHECK((action_kind='release')=(target_link_id IS NOT NULL)),CHECK(target_link_id IS DISTINCT FROM id),
 FOREIGN KEY(business_id,alias_envelope_id,alias_revision_id) REFERENCES crest.owner_external_evidence_revisions(business_id,envelope_id,id),
 FOREIGN KEY(business_id,canonical_envelope_id,canonical_revision_id) REFERENCES crest.owner_external_evidence_revisions(business_id,envelope_id,id),
 FOREIGN KEY(business_id,target_link_id) REFERENCES crest.owner_external_alias_actions(business_id,id),
 FOREIGN KEY(business_id,operation_id,created_by) REFERENCES crest_private.operations(business_id,operation_id,actor_id)
);
CREATE UNIQUE INDEX owner_external_alias_single_release ON crest.owner_external_alias_actions(business_id,target_link_id) WHERE action_kind='release';
CREATE INDEX owner_external_alias_sources ON crest.owner_external_alias_actions(business_id,alias_envelope_id,sequence);
CREATE INDEX owner_external_alias_targets ON crest.owner_external_alias_actions(business_id,canonical_envelope_id,sequence);
ALTER TABLE crest.owner_external_alias_actions ENABLE ROW LEVEL SECURITY;
ALTER TABLE crest.owner_external_alias_actions FORCE ROW LEVEL SECURITY;
GRANT SELECT,INSERT ON crest.owner_external_alias_actions TO crest_finance_account_owner;
GRANT SELECT ON crest.owner_external_alias_actions TO crest_finance_integrity_owner;
CREATE POLICY external_alias_read ON crest.owner_external_alias_actions FOR SELECT TO crest_finance_account_owner USING(business_id=nullif(current_setting('crest.business_id',true),'')::uuid);
CREATE POLICY external_alias_integrity ON crest.owner_external_alias_actions FOR SELECT TO crest_finance_integrity_owner USING(true);
CREATE POLICY external_alias_append ON crest.owner_external_alias_actions FOR INSERT TO crest_finance_account_owner WITH CHECK(
 business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND created_by=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid
 AND EXISTS(SELECT FROM crest_private.operations o WHERE(o.business_id,o.operation_id,o.actor_id)=(owner_external_alias_actions.business_id,owner_external_alias_actions.operation_id,owner_external_alias_actions.created_by) AND o.state='pending' AND o.command_type='finance.owner.external_alias.'||owner_external_alias_actions.action_kind));
CREATE TRIGGER external_alias_retained BEFORE UPDATE OR DELETE OR TRUNCATE ON crest.owner_external_alias_actions FOR EACH STATEMENT EXECUTE FUNCTION crest_private.reject_command_history_removal();
CREATE POLICY external_alias_operation_read ON crest_private.operations FOR SELECT TO crest_finance_account_owner USING(command_type IN('finance.owner.external_alias.link','finance.owner.external_alias.release') AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
CREATE POLICY external_alias_operation_claim ON crest_private.operations FOR INSERT TO crest_finance_account_owner WITH CHECK(command_type IN('finance.owner.external_alias.link','finance.owner.external_alias.release') AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND created_by=actor_id AND state='pending' AND schema_version=1 AND origin='manual' AND import_row_id IS NULL);
CREATE POLICY external_alias_operation_finish ON crest_private.operations FOR UPDATE TO crest_finance_account_owner USING(command_type IN('finance.owner.external_alias.link','finance.owner.external_alias.release') AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND state='pending') WITH CHECK(command_type IN('finance.owner.external_alias.link','finance.owner.external_alias.release') AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND state='committed' AND result_schema_version=1);
CREATE POLICY external_alias_operation_integrity ON crest_private.operations FOR SELECT TO crest_finance_integrity_owner USING(command_type IN('finance.owner.external_alias.link','finance.owner.external_alias.release'));
CREATE POLICY external_alias_audit_integrity ON crest_private.audit_events FOR SELECT TO crest_finance_integrity_owner USING(entity_kind='owner_external_alias_actions');
CREATE POLICY external_alias_audit_original ON crest_private.audit_events FOR SELECT TO crest_finance_account_owner USING(entity_kind='owner_external_alias_actions' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
CREATE POLICY external_alias_audit_append ON crest_private.audit_events FOR INSERT TO crest_finance_account_owner WITH CHECK(entity_kind='owner_external_alias_actions' AND action IN('record','release') AND entity_version=1 AND origin='manual' AND import_row_id IS NULL AND reason IS NOT NULL AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND created_by=actor_id);
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.owner_external_alias_body(value jsonb) RETURNS jsonb LANGUAGE plpgsql IMMUTABLE SET search_path=pg_catalog,pg_temp AS $body$
DECLARE name text;ref jsonb;proof jsonb;
BEGIN
 IF jsonb_typeof(value) IS DISTINCT FROM 'object' OR NOT value?&ARRAY['reference','actionKind','aliasEnvelopeId','aliasRevisionId','canonicalEnvelopeId','canonicalRevisionId','targetLinkId','evidence','reason'] OR value-ARRAY['reference','actionKind','aliasEnvelopeId','aliasRevisionId','canonicalEnvelopeId','canonicalRevisionId','targetLinkId','evidence','reason']<>'{}'::jsonb OR octet_length(value::text)>8192 OR jsonb_typeof(value->'actionKind') IS DISTINCT FROM 'string' OR value->>'actionKind' NOT IN('link','release')
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_EXTERNAL_ALIAS_INPUT_REQUIRED';END IF;
 ref:=value->'reference';proof:=value->'evidence';
 IF jsonb_typeof(ref) IS DISTINCT FROM 'object' OR NOT ref?&ARRAY['operationId','recoveryEpoch','actionId'] OR ref-ARRAY['operationId','recoveryEpoch','actionId']<>'{}'::jsonb
 OR EXISTS(SELECT FROM jsonb_each(ref) field WHERE jsonb_typeof(field.value) IS DISTINCT FROM 'string' OR field.value#>>'{}'!~'^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$') OR(SELECT count(DISTINCT field.value) FROM jsonb_each(ref) field)<>3
 OR jsonb_typeof(proof) IS DISTINCT FROM 'object' OR NOT proof?&ARRAY['reference','sha256'] OR proof-ARRAY['reference','sha256']<>'{}'::jsonb
 OR jsonb_typeof(proof->'reference') IS DISTINCT FROM 'string' OR char_length(proof->>'reference') NOT BETWEEN 1 AND 200 OR proof->>'reference'<>btrim(proof->>'reference') OR proof->>'reference'~'[[:cntrl:]]' OR jsonb_typeof(proof->'sha256') IS DISTINCT FROM 'string' OR proof->>'sha256'!~'^[a-f0-9]{64}$'
 OR jsonb_typeof(value->'reason') IS DISTINCT FROM 'string' OR char_length(value->>'reason') NOT BETWEEN 1 AND 1000 OR value->>'reason'<>btrim(value->>'reason') OR value->>'reason'~'[[:cntrl:]]'
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_EXTERNAL_ALIAS_INPUT_REQUIRED';END IF;
 FOREACH name IN ARRAY ARRAY['aliasEnvelopeId','aliasRevisionId','canonicalEnvelopeId','canonicalRevisionId'] LOOP
  IF jsonb_typeof(value->name) IS DISTINCT FROM 'string' OR value->>name!~'^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_EXTERNAL_ALIAS_INPUT_REQUIRED';END IF;
 END LOOP;
 IF value->>'aliasEnvelopeId'=value->>'canonicalEnvelopeId' OR value->>'aliasRevisionId'=value->>'canonicalRevisionId'
 OR(value->>'actionKind'='link' AND value->'targetLinkId'<>'null'::jsonb)
 OR(value->>'actionKind'='release' AND(jsonb_typeof(value->'targetLinkId') IS DISTINCT FROM 'string' OR value->>'targetLinkId'!~'^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$' OR value->>'targetLinkId'=ref->>'actionId'))
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_EXTERNAL_ALIAS_INPUT_REQUIRED';END IF;
 RETURN value;
END $body$;
REVOKE ALL ON FUNCTION crest_private.owner_external_alias_body(jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.owner_external_alias_body(jsonb) TO crest_finance_account_owner;
CREATE FUNCTION crest_private.owner_external_alias_source_proof(business uuid,alias_envelope uuid,alias_revision uuid,canonical_envelope uuid,canonical_revision uuid) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $source$
DECLARE a jsonb;c jsonb;ab numeric;ap numeric;cb numeric;cp numeric;
BEGIN
 a:=crest_private.owner_external_evidence_snapshot(business,alias_revision);c:=crest_private.owner_external_evidence_snapshot(business,canonical_revision);
 IF a->'reference'->>'envelopeId' IS DISTINCT FROM alias_envelope::text OR c->'reference'->>'envelopeId' IS DISTINCT FROM canonical_envelope::text OR alias_envelope=canonical_envelope
 OR(a->'channel'->>'channelId',a->'channel'->>'kind',a->'channel'->>'providerNamespace',a->'channel'->>'maskedSuffix') IS DISTINCT FROM(c->'channel'->>'channelId',c->'channel'->>'kind',c->'channel'->>'providerNamespace',c->'channel'->>'maskedSuffix')
 OR(a->'receipt'->'content'->>'externalOn',a->'receipt'->'content'->>'signedCents') IS DISTINCT FROM(c->'receipt'->'content'->>'externalOn',c->'receipt'->'content'->>'signedCents')
 OR a->'receipt'->'content'->>'providerStatus'<>'confirmed' OR c->'receipt'->'content'->>'providerStatus'<>'confirmed'
 OR EXISTS(SELECT FROM crest.money_channel_versions va JOIN crest.money_channel_versions vc ON vc.business_id=va.business_id WHERE va.business_id=business AND va.id=(a->'receipt'->>'channelVersionId')::uuid AND vc.id=(c->'receipt'->>'channelVersionId')::uuid AND((va.owner_actor_id,va.account_id,va.ownership_scope) IS DISTINCT FROM(vc.owner_actor_id,vc.account_id,vc.ownership_scope) OR va.ownership_scope<>'mixed_personal'))
 OR EXISTS(SELECT FROM jsonb_array_elements(a->'receipt'->'content'->'allocations') x WHERE x->>'scope'='unknown') OR EXISTS(SELECT FROM jsonb_array_elements(c->'receipt'->'content'->'allocations') x WHERE x->>'scope'='unknown')
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_EXTERNAL_ALIAS_SOURCE_REQUIRED';END IF;
 SELECT coalesce(sum((x->>'signedCents')::numeric) FILTER(WHERE x->>'scope'='business'),0),coalesce(sum((x->>'signedCents')::numeric) FILTER(WHERE x->>'scope'='personal'),0) INTO ab,ap FROM jsonb_array_elements(a->'receipt'->'content'->'allocations') x;
 SELECT coalesce(sum((x->>'signedCents')::numeric) FILTER(WHERE x->>'scope'='business'),0),coalesce(sum((x->>'signedCents')::numeric) FILTER(WHERE x->>'scope'='personal'),0) INTO cb,cp FROM jsonb_array_elements(c->'receipt'->'content'->'allocations') x;
 IF(ab,ap) IS DISTINCT FROM(cb,cp) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_EXTERNAL_ALIAS_SOURCE_REQUIRED';END IF;
 RETURN jsonb_build_object('sourceSha256',encode(sha256(convert_to(jsonb_build_array(a,c)::text,'UTF8')),'hex'),'externalOn',a->'receipt'->'content'->>'externalOn','signedCents',a->'receipt'->'content'->>'signedCents','businessCents',ab::text,'excludedPersonalCents',ap::text);
END $source$;
REVOKE ALL ON FUNCTION crest_private.owner_external_alias_source_proof(uuid,uuid,uuid,uuid,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.owner_external_alias_source_proof(uuid,uuid,uuid,uuid,uuid) TO crest_finance_account_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;

GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.owner_external_alias_action_receipt(business uuid,action uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $receipt$
DECLARE a crest.owner_external_alias_actions;t crest.owner_external_alias_actions;o record;proof jsonb;expected_receipt jsonb;command text;audit_action text;
BEGIN
 SELECT * INTO STRICT a FROM crest.owner_external_alias_actions WHERE(business_id,id)=(business,action);
 IF a.sequence<>(SELECT count(*) FROM crest.owner_external_alias_actions WHERE business_id=business AND sequence<=a.sequence) OR a.body IS DISTINCT FROM crest_private.owner_external_alias_body(a.body)
 OR(a.body->'reference'->>'operationId',a.body->'reference'->>'recoveryEpoch',a.body->'reference'->>'actionId',a.body->>'actionKind',a.body->>'aliasEnvelopeId',a.body->>'aliasRevisionId',a.body->>'canonicalEnvelopeId',a.body->>'canonicalRevisionId',a.body->>'targetLinkId') IS DISTINCT FROM(a.operation_id::text,a.recovery_epoch::text,a.id::text,a.action_kind,a.alias_envelope_id::text,a.alias_revision_id::text,a.canonical_envelope_id::text,a.canonical_revision_id::text,a.target_link_id::text)
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_EXTERNAL_ALIAS_HISTORY_REQUIRED';END IF;
 IF a.action_kind='link' THEN proof:=crest_private.owner_external_alias_source_proof(business,a.alias_envelope_id,a.alias_revision_id,a.canonical_envelope_id,a.canonical_revision_id);audit_action:='record';
 ELSE
  SELECT * INTO STRICT t FROM crest.owner_external_alias_actions WHERE(business_id,id)=(business,a.target_link_id);
  IF t.action_kind<>'link' OR t.sequence>=a.sequence OR(t.alias_envelope_id,t.alias_revision_id,t.canonical_envelope_id,t.canonical_revision_id) IS DISTINCT FROM(a.alias_envelope_id,a.alias_revision_id,a.canonical_envelope_id,a.canonical_revision_id)
  THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_EXTERNAL_ALIAS_HISTORY_REQUIRED';END IF;
  PERFORM crest_private.owner_external_alias_action_receipt(business,t.id);proof:='{}';audit_action:='release';
 END IF;
 command:='finance.owner.external_alias.'||a.action_kind;
 expected_receipt:=jsonb_build_object('schemaVersion',1,'businessId',business,'actionId',a.id,'actionKind',a.action_kind,'sequence',a.sequence::text,'operationId',a.operation_id,'recoveryEpoch',a.recovery_epoch,
  'aliasEnvelopeId',a.alias_envelope_id,'aliasRevisionId',a.alias_revision_id,'canonicalEnvelopeId',a.canonical_envelope_id,'canonicalRevisionId',a.canonical_revision_id,'targetLinkId',a.target_link_id,'body',a.body,'proof',proof);
 SELECT command_type,state,schema_version,result_schema_version,result,actor_id,created_by,origin,import_row_id,payload_hash,recovery_epoch INTO STRICT o FROM crest_private.operations WHERE(business_id,operation_id)=(business,a.operation_id);
 IF(o.command_type,o.state,o.schema_version,o.result_schema_version,o.actor_id,o.created_by,o.origin,o.recovery_epoch) IS DISTINCT FROM(command,'committed'::text,1,1,a.created_by,a.created_by,'manual'::text,a.recovery_epoch)
 OR o.import_row_id IS NOT NULL OR o.result IS DISTINCT FROM expected_receipt OR o.payload_hash<>encode(sha256(convert_to(jsonb_build_array(command,1,business,a.created_by,a.recovery_epoch,a.body)::text,'UTF8')),'hex')
 OR EXISTS(SELECT FROM crest.atomic_finance_groups WHERE business_id=business AND operation_id=a.operation_id)
 OR NOT EXISTS(SELECT FROM crest_private.audit_events e WHERE(e.business_id,e.operation_id,e.actor_id,e.created_by,e.entity_kind,e.entity_id,e.entity_version,e.action,e.reason,e.origin)=(business,a.operation_id,a.created_by,a.created_by,'owner_external_alias_actions',a.id,1,audit_action,a.body->>'reason','manual') AND e.import_row_id IS NULL AND e.delta=jsonb_build_object('schemaVersion',1,'before',NULL,'after',expected_receipt))
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_EXTERNAL_ALIAS_AUDIT_REQUIRED';END IF;
 RETURN expected_receipt;
END $receipt$;
REVOKE ALL ON FUNCTION crest_private.owner_external_alias_action_receipt(uuid,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.owner_external_alias_action_receipt(uuid,uuid) TO crest_finance_account_owner;
CREATE FUNCTION crest_private.verify_owner_external_alias_action() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $verify$
BEGIN PERFORM crest_private.owner_external_alias_action_receipt(NEW.business_id,NEW.id);RETURN NULL;END $verify$;
REVOKE ALL ON FUNCTION crest_private.verify_owner_external_alias_action() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.verify_owner_external_alias_action() TO crest_schema_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
SET LOCAL ROLE crest_schema_owner;
CREATE CONSTRAINT TRIGGER owner_external_alias_verify AFTER INSERT ON crest.owner_external_alias_actions DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION crest_private.verify_owner_external_alias_action();
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_private.lock_owner_external_alias_action() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $fence$
DECLARE target crest.owner_external_alias_actions;
BEGIN
 PERFORM id FROM crest_private.finance_controls WHERE business_id=NEW.business_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='FINANCE_ACCOUNT_SETUP_REQUIRED';END IF;
 IF NEW.action_kind='link' THEN
  IF NEW.alias_revision_id IS DISTINCT FROM(SELECT r.id FROM crest.owner_external_evidence_revisions r WHERE r.business_id=NEW.business_id AND r.envelope_id=NEW.alias_envelope_id ORDER BY r.sequence DESC LIMIT 1)
  OR NEW.canonical_revision_id IS DISTINCT FROM(SELECT r.id FROM crest.owner_external_evidence_revisions r WHERE r.business_id=NEW.business_id AND r.envelope_id=NEW.canonical_envelope_id ORDER BY r.sequence DESC LIMIT 1)
  THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='OWNER_EXTERNAL_ALIAS_SOURCE_CHANGED';END IF;
  IF EXISTS(SELECT FROM crest.owner_external_alias_actions a WHERE a.business_id=NEW.business_id AND a.action_kind='link'
   AND(a.alias_envelope_id IN(NEW.alias_envelope_id,NEW.canonical_envelope_id) OR a.canonical_envelope_id=NEW.alias_envelope_id)
   AND NOT EXISTS(SELECT FROM crest.owner_external_alias_actions released WHERE(released.business_id,released.target_link_id)=(a.business_id,a.id)))
  THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_EXTERNAL_ALIAS_CHAIN_REQUIRED';END IF;
  IF EXISTS(SELECT FROM crest.owner_external_match_actions m WHERE m.business_id=NEW.business_id AND m.envelope_id=NEW.alias_envelope_id AND m.action_kind='match' AND NOT EXISTS(SELECT FROM crest.owner_external_match_actions released WHERE(released.business_id,released.target_match_id)=(m.business_id,m.id)))
  THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_EXTERNAL_ALIAS_MATCH_RELEASE_REQUIRED';END IF;
 ELSE
  SELECT * INTO STRICT target FROM crest.owner_external_alias_actions WHERE(business_id,id)=(NEW.business_id,NEW.target_link_id);
  IF target.action_kind<>'link' OR(target.alias_envelope_id,target.alias_revision_id,target.canonical_envelope_id,target.canonical_revision_id) IS DISTINCT FROM(NEW.alias_envelope_id,NEW.alias_revision_id,NEW.canonical_envelope_id,NEW.canonical_revision_id)
  OR EXISTS(SELECT FROM crest.owner_external_alias_actions a WHERE(a.business_id,a.target_link_id)=(NEW.business_id,target.id))
  THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_EXTERNAL_ALIAS_RELEASE_REQUIRED';END IF;
 END IF;
 RETURN NEW;
END $fence$;
REVOKE ALL ON FUNCTION crest_private.lock_owner_external_alias_action() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.lock_owner_external_alias_action() TO crest_schema_owner;
CREATE FUNCTION crest_private.refuse_owner_external_alias_match() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $match$
BEGIN
 PERFORM id FROM crest_private.finance_controls WHERE business_id=NEW.business_id FOR UPDATE;
 IF NEW.action_kind='match' AND EXISTS(SELECT FROM crest.owner_external_alias_actions a WHERE a.business_id=NEW.business_id AND a.alias_envelope_id=NEW.envelope_id AND a.action_kind='link' AND NOT EXISTS(SELECT FROM crest.owner_external_alias_actions released WHERE(released.business_id,released.target_link_id)=(a.business_id,a.id)))
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_EXTERNAL_ALIAS_MATCH_RELEASE_REQUIRED';END IF;
 RETURN NEW;
END $match$;
REVOKE ALL ON FUNCTION crest_private.refuse_owner_external_alias_match() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.refuse_owner_external_alias_match() TO crest_schema_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_account_owner;
SET LOCAL ROLE crest_schema_owner;
CREATE TRIGGER owner_external_alias_fence BEFORE INSERT ON crest.owner_external_alias_actions FOR EACH ROW EXECUTE FUNCTION crest_private.lock_owner_external_alias_action();
CREATE TRIGGER owner_external_alias_match_fence BEFORE INSERT ON crest.owner_external_match_actions FOR EACH ROW EXECUTE FUNCTION crest_private.refuse_owner_external_alias_match();
RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.record_fictional_owner_external_alias(
 credential_hash bytea,expected_session uuid,expected_actor uuid,expected_issuer text,expected_subject uuid,expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,expected_epoch uuid,body jsonb
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $save$
DECLARE operation uuid;action uuid;claimed uuid;digest text;prior crest_private.operations;next_sequence bigint;proof jsonb;receipt jsonb;command text;alias_envelope uuid;alias_revision uuid;canonical_envelope uuid;canonical_revision uuid;target uuid;
BEGIN
 body:=crest_private.owner_external_alias_body(body);operation:=(body->'reference'->>'operationId')::uuid;action:=(body->'reference'->>'actionId')::uuid;
 IF expected_epoch IS NULL OR(body->'reference'->>'recoveryEpoch')::uuid<>expected_epoch THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_EXTERNAL_ALIAS_INPUT_REQUIRED';END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 PERFORM set_config('crest.business_id',requested_business::text,true),set_config('crest.actor_id',expected_actor::text,true),set_config('crest.operation_id',operation::text,true);
 command:='finance.owner.external_alias.'||(body->>'actionKind');digest:=encode(sha256(convert_to(jsonb_build_array(command,1,requested_business,expected_actor,expected_epoch,body)::text,'UTF8')),'hex');
 INSERT INTO crest_private.operations(business_id,operation_id,actor_id,command_type,schema_version,recovery_epoch,payload_hash,created_by,origin)
 VALUES(requested_business,operation,expected_actor,command,1,expected_epoch,digest,expected_actor,'manual') ON CONFLICT(business_id,operation_id) DO NOTHING RETURNING id INTO claimed;
 IF claimed IS NULL THEN
  SELECT * INTO prior FROM crest_private.operations WHERE(business_id,operation_id)=(requested_business,operation);
  IF NOT FOUND OR prior.state<>'committed' OR(prior.command_type,prior.recovery_epoch,prior.payload_hash) IS DISTINCT FROM(command,expected_epoch,digest) THEN RETURN jsonb_build_object('state','conflict','reason','operation');END IF;
  RETURN jsonb_build_object('state','committed','receipt',crest_private.owner_external_alias_action_receipt(requested_business,action));
 END IF;
 PERFORM id FROM crest_private.finance_controls WHERE business_id=requested_business FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='FINANCE_ACCOUNT_SETUP_REQUIRED';END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 alias_envelope:=(body->>'aliasEnvelopeId')::uuid;alias_revision:=(body->>'aliasRevisionId')::uuid;canonical_envelope:=(body->>'canonicalEnvelopeId')::uuid;canonical_revision:=(body->>'canonicalRevisionId')::uuid;target:=(body->>'targetLinkId')::uuid;
 proof:=CASE WHEN body->>'actionKind'='link' THEN crest_private.owner_external_alias_source_proof(requested_business,alias_envelope,alias_revision,canonical_envelope,canonical_revision) ELSE '{}'::jsonb END;
 SELECT coalesce(max(sequence),0)+1 INTO next_sequence FROM crest.owner_external_alias_actions WHERE business_id=requested_business;
 INSERT INTO crest.owner_external_alias_actions(id,business_id,sequence,action_kind,alias_envelope_id,alias_revision_id,canonical_envelope_id,canonical_revision_id,target_link_id,body,operation_id,recovery_epoch,created_by)
 VALUES(action,requested_business,next_sequence,body->>'actionKind',alias_envelope,alias_revision,canonical_envelope,canonical_revision,target,body,operation,expected_epoch,expected_actor);
 receipt:=jsonb_build_object('schemaVersion',1,'businessId',requested_business,'actionId',action,'actionKind',body->>'actionKind','sequence',next_sequence::text,'operationId',operation,'recoveryEpoch',expected_epoch,'aliasEnvelopeId',alias_envelope,'aliasRevisionId',alias_revision,'canonicalEnvelopeId',canonical_envelope,'canonicalRevisionId',canonical_revision,'targetLinkId',target,'body',body,'proof',proof);
 INSERT INTO crest_private.audit_events(business_id,operation_id,actor_id,created_by,entity_kind,entity_id,entity_version,action,reason,delta,origin)
 VALUES(requested_business,operation,expected_actor,expected_actor,'owner_external_alias_actions',action,1,CASE WHEN body->>'actionKind'='link' THEN 'record' ELSE 'release' END,body->>'reason',jsonb_build_object('schemaVersion',1,'before',NULL,'after',receipt),'manual');
 UPDATE crest_private.operations SET state='committed',result_schema_version=1,result=receipt WHERE(business_id,operation_id)=(requested_business,operation);
 RETURN jsonb_build_object('state','committed','receipt',receipt);
END $save$;
REVOKE ALL ON FUNCTION crest_commands.record_fictional_owner_external_alias(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,jsonb) FROM PUBLIC;
CREATE FUNCTION crest_commands.lookup_fictional_owner_external_alias(
 credential_hash bytea,expected_session uuid,expected_actor uuid,expected_issuer text,expected_subject uuid,expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,
 original_epoch uuid,original_operation uuid,original_action uuid,original_kind text
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $lookup$
DECLARE saved crest_private.operations;
BEGIN
 IF original_epoch IS NULL OR original_operation IS NULL OR original_action IS NULL OR original_kind IS NULL OR original_kind NOT IN('link','release') OR original_operation IN(original_epoch,original_action) OR original_epoch=original_action THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_EXTERNAL_ALIAS_INPUT_REQUIRED';END IF;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 PERFORM set_config('crest.business_id',requested_business::text,true),set_config('crest.actor_id',expected_actor::text,true),set_config('crest.operation_id',original_operation::text,true);
 SELECT * INTO saved FROM crest_private.operations WHERE(business_id,operation_id)=(requested_business,original_operation);
 IF NOT FOUND THEN RETURN jsonb_build_object('state',CASE WHEN EXISTS(SELECT FROM crest_private.business_recovery_authorities WHERE business_id=requested_business AND active_epoch=original_epoch) THEN 'absent' ELSE 'review_required' END);END IF;
 IF(saved.command_type,saved.state,saved.recovery_epoch) IS DISTINCT FROM('finance.owner.external_alias.'||original_kind,'committed'::text,original_epoch) OR saved.result->>'actionId' IS DISTINCT FROM original_action::text THEN RETURN jsonb_build_object('state','review_required');END IF;
 RETURN jsonb_build_object('state','committed','receipt',crest_private.owner_external_alias_action_receipt(requested_business,original_action));
END $lookup$;
REVOKE ALL ON FUNCTION crest_commands.lookup_fictional_owner_external_alias(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,text) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;

-- END planning/proposals/owner_external_alias163.sql

-- BEGIN planning/proposals/owner_external_alias163_retirement.sql
-- Held163 absent-attempt closure. Keep the accepted alias core bytes unchanged.
RESET ROLE;
DO $baseline$ BEGIN
 IF(SELECT count(*) FROM supabase_migrations.schema_migrations)<>162 OR NOT EXISTS(SELECT FROM supabase_migrations.schema_migrations WHERE version='20270522185000' AND name='fee_original_current') OR to_regclass('crest.owner_external_alias_actions') IS NULL
 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_EXTERNAL_ALIAS_BASELINE_REQUIRED';END IF;
END $baseline$;
SET LOCAL ROLE crest_schema_owner;
CREATE POLICY external_alias_retire_operation_read ON crest_private.operations FOR SELECT TO crest_finance_account_owner USING(command_type='finance.owner.external_alias.retire' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
CREATE POLICY external_alias_retire_operation_claim ON crest_private.operations FOR INSERT TO crest_finance_account_owner WITH CHECK(command_type='finance.owner.external_alias.retire' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND created_by=actor_id AND state='pending' AND schema_version=1 AND origin='manual' AND import_row_id IS NULL);
CREATE POLICY external_alias_retire_operation_finish ON crest_private.operations FOR UPDATE TO crest_finance_account_owner USING(command_type='finance.owner.external_alias.retire' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND state='pending') WITH CHECK(command_type='finance.owner.external_alias.retire' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND state='committed' AND result_schema_version=1);
CREATE POLICY external_alias_retire_operation_integrity ON crest_private.operations FOR SELECT TO crest_finance_integrity_owner USING(command_type='finance.owner.external_alias.retire');
CREATE POLICY external_alias_retire_audit_append ON crest_private.audit_events FOR INSERT TO crest_finance_account_owner WITH CHECK(entity_kind='owner_external_alias_actions' AND action='retire' AND entity_version=1 AND origin='manual' AND import_row_id IS NULL AND reason IS NOT NULL AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND created_by=actor_id);
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.owner_external_alias_retirement_receipt(business uuid,operation uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $receipt$
DECLARE o record;r jsonb;retire_reason text;
BEGIN
 SELECT command_type,state,schema_version,result_schema_version,result,actor_id,created_by,origin,import_row_id,payload_hash,recovery_epoch INTO STRICT o FROM crest_private.operations WHERE(business_id,operation_id)=(business,operation);
 r:=o.result;retire_reason:=r->>'reason';
 IF(o.command_type,o.state,o.schema_version,o.result_schema_version,o.created_by,o.origin) IS DISTINCT FROM('finance.owner.external_alias.retire'::text,'committed'::text,1,1,o.actor_id,'manual'::text) OR o.import_row_id IS NOT NULL
 OR r IS DISTINCT FROM jsonb_build_object('schemaVersion',1,'businessId',business,'operationId',operation,'actionId',r->>'actionId','originalKind',r->>'originalKind','originalEpoch',r->>'originalEpoch','reviewEpoch',o.recovery_epoch,'reason',retire_reason,'auditEventId',r->>'auditEventId')
 OR r->>'originalKind' IS NULL OR r->>'originalKind' NOT IN('link','release') OR r->>'actionId' IS NULL OR r->>'originalEpoch' IS NULL OR r->>'auditEventId' IS NULL
 OR retire_reason IS NULL OR char_length(retire_reason) NOT BETWEEN 1 AND 1000 OR retire_reason<>btrim(retire_reason) OR retire_reason~'[[:cntrl:]]'
 OR o.payload_hash<>encode(sha256(convert_to(jsonb_build_array('finance.owner.external_alias.retire',1,business,o.actor_id,o.recovery_epoch,(r->>'originalEpoch')::uuid,operation,(r->>'actionId')::uuid,r->>'originalKind',retire_reason)::text,'UTF8')),'hex')
 OR EXISTS(SELECT FROM crest.owner_external_alias_actions a WHERE a.business_id=business AND(a.id=(r->>'actionId')::uuid OR a.operation_id=operation)) OR EXISTS(SELECT FROM crest.atomic_finance_groups g WHERE(g.business_id,g.operation_id)=(business,operation))
 OR NOT EXISTS(SELECT FROM crest_private.audit_events a WHERE(a.id,a.business_id,a.operation_id,a.actor_id,a.created_by,a.entity_kind,a.entity_id,a.entity_version,a.action,a.reason,a.origin)=((r->>'auditEventId')::uuid,business,operation,o.actor_id,o.actor_id,'owner_external_alias_actions',(r->>'actionId')::uuid,1,'retire',retire_reason,'manual') AND a.import_row_id IS NULL AND a.delta=jsonb_build_object('schemaVersion',1,'before',NULL,'after',r))
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_EXTERNAL_ALIAS_RETIREMENT_REQUIRED';END IF;
 RETURN r;
END $receipt$;
REVOKE ALL ON FUNCTION crest_private.owner_external_alias_retirement_receipt(uuid,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.owner_external_alias_retirement_receipt(uuid,uuid) TO crest_finance_account_owner;
CREATE FUNCTION crest_private.verify_owner_external_alias_retirement() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $verify$
BEGIN PERFORM crest_private.owner_external_alias_retirement_receipt(NEW.business_id,NEW.operation_id);RETURN NULL;END $verify$;
REVOKE ALL ON FUNCTION crest_private.verify_owner_external_alias_retirement() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.verify_owner_external_alias_retirement() TO crest_schema_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
SET LOCAL ROLE crest_schema_owner;
CREATE CONSTRAINT TRIGGER owner_external_alias_retirement_verify AFTER INSERT OR UPDATE ON crest_private.operations DEFERRABLE INITIALLY DEFERRED FOR EACH ROW WHEN(NEW.command_type='finance.owner.external_alias.retire' AND NEW.state='committed') EXECUTE FUNCTION crest_private.verify_owner_external_alias_retirement();
RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.lookup_fictional_owner_external_alias_current(
 credential_hash bytea,expected_session uuid,expected_actor uuid,expected_issuer text,expected_subject uuid,expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,
 original_epoch uuid,original_operation uuid,original_action uuid,original_kind text
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $lookup$
DECLARE saved crest_private.operations;r jsonb;
BEGIN
 IF original_epoch IS NULL OR original_operation IS NULL OR original_action IS NULL OR original_kind IS NULL OR original_kind NOT IN('link','release') OR original_operation IN(original_epoch,original_action) OR original_epoch=original_action THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_EXTERNAL_ALIAS_INPUT_REQUIRED';END IF;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 PERFORM set_config('crest.business_id',requested_business::text,true),set_config('crest.actor_id',expected_actor::text,true),set_config('crest.operation_id',original_operation::text,true);
 SELECT * INTO saved FROM crest_private.operations WHERE(business_id,operation_id)=(requested_business,original_operation);
 IF FOUND AND saved.command_type='finance.owner.external_alias.retire' AND saved.state='committed' THEN
  r:=crest_private.owner_external_alias_retirement_receipt(requested_business,original_operation);
  IF(r->>'actionId',r->>'originalKind',r->>'originalEpoch') IS DISTINCT FROM(original_action::text,original_kind,original_epoch::text) THEN RETURN jsonb_build_object('state','review_required');END IF;
  RETURN jsonb_build_object('state','retired','receipt',r);
 END IF;
 RETURN crest_commands.lookup_fictional_owner_external_alias($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12);
END $lookup$;
REVOKE ALL ON FUNCTION crest_commands.lookup_fictional_owner_external_alias_current(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,text) FROM PUBLIC;
CREATE FUNCTION crest_commands.retire_fictional_owner_external_alias(
 credential_hash bytea,expected_session uuid,expected_actor uuid,expected_issuer text,expected_subject uuid,expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,review_epoch uuid,
 original_epoch uuid,original_operation uuid,original_action uuid,original_kind text,reason text
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $retire$
DECLARE original jsonb;r jsonb;claimed uuid;digest text;audit uuid:=gen_random_uuid();
BEGIN
 IF reason IS NULL OR char_length(reason) NOT BETWEEN 1 AND 1000 OR reason<>btrim(reason) OR reason~'[[:cntrl:]]' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_EXTERNAL_ALIAS_INPUT_REQUIRED';END IF;
 original:=crest_commands.lookup_fictional_owner_external_alias_current($1,$2,$3,$4,$5,$6,$7,$8,$10,$11,$12,$13);
 IF original->>'state'<>'absent' THEN RETURN original;END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 r:=jsonb_build_object('schemaVersion',1,'businessId',requested_business,'operationId',original_operation,'actionId',original_action,'originalKind',original_kind,'originalEpoch',original_epoch,'reviewEpoch',review_epoch,'reason',reason,'auditEventId',audit);
 digest:=encode(sha256(convert_to(jsonb_build_array('finance.owner.external_alias.retire',1,requested_business,expected_actor,review_epoch,original_epoch,original_operation,original_action,original_kind,reason)::text,'UTF8')),'hex');
 INSERT INTO crest_private.operations(business_id,operation_id,actor_id,command_type,schema_version,recovery_epoch,payload_hash,created_by,origin)
 VALUES(requested_business,original_operation,expected_actor,'finance.owner.external_alias.retire',1,review_epoch,digest,expected_actor,'manual') ON CONFLICT(business_id,operation_id) DO NOTHING RETURNING id INTO claimed;
 IF claimed IS NULL THEN RETURN crest_commands.lookup_fictional_owner_external_alias_current($1,$2,$3,$4,$5,$6,$7,$8,$10,$11,$12,$13);END IF;
 PERFORM id FROM crest_private.finance_controls WHERE business_id=requested_business FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='FINANCE_ACCOUNT_SETUP_REQUIRED';END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 IF EXISTS(SELECT FROM crest.owner_external_alias_actions a WHERE a.business_id=requested_business AND(a.id=original_action OR a.operation_id=original_operation)) THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='OWNER_EXTERNAL_ALIAS_SOURCE_CHANGED';END IF;
 INSERT INTO crest_private.audit_events(id,business_id,operation_id,actor_id,created_by,entity_kind,entity_id,entity_version,action,reason,delta,origin)
 VALUES(audit,requested_business,original_operation,expected_actor,expected_actor,'owner_external_alias_actions',original_action,1,'retire',reason,jsonb_build_object('schemaVersion',1,'before',NULL,'after',r),'manual');
 UPDATE crest_private.operations SET state='committed',result_schema_version=1,result=r WHERE(business_id,operation_id)=(requested_business,original_operation);
 RETURN jsonb_build_object('state','retired','receipt',r);
END $retire$;
REVOKE ALL ON FUNCTION crest_commands.retire_fictional_owner_external_alias(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,text,text) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;

-- END planning/proposals/owner_external_alias163_retirement.sql

-- BEGIN planning/proposals/owner_external_alias163_workspace.sql
-- Held transaction-specific alias workspace; no accounting date-window input.
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.owner_external_alias_workspace_data(business uuid,envelope uuid) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $workspace$
DECLARE source jsonb;other jsonb;proof jsonb;selected record;active crest.owner_external_alias_actions;candidates jsonb:='[]';history jsonb:='[]';canonical jsonb:=NULL;counted integer:=0;source_match boolean;incoming boolean;alias_sequence bigint;result jsonb;
BEGIN
 IF NOT EXISTS(SELECT FROM crest.owner_external_envelopes e WHERE(e.business_id,e.id)=(business,envelope)) THEN RETURN jsonb_build_object('state','absent');END IF;
 SELECT crest_private.owner_external_evidence_snapshot(business,r.id) INTO STRICT source FROM crest.owner_external_evidence_revisions r WHERE r.business_id=business AND r.envelope_id=envelope ORDER BY r.sequence DESC LIMIT 1;
 SELECT coalesce(max(sequence),0) INTO alias_sequence FROM crest.owner_external_alias_actions WHERE business_id=business;
 SELECT * INTO active FROM crest.owner_external_alias_actions a WHERE a.business_id=business AND a.alias_envelope_id=envelope AND a.action_kind='link' AND NOT EXISTS(SELECT FROM crest.owner_external_alias_actions released WHERE(released.business_id,released.target_link_id)=(a.business_id,a.id));
 IF active.id IS NOT NULL THEN SELECT crest_private.owner_external_evidence_snapshot(business,r.id) INTO STRICT canonical FROM crest.owner_external_evidence_revisions r WHERE r.business_id=business AND r.envelope_id=active.canonical_envelope_id ORDER BY r.sequence DESC LIMIT 1;END IF;
 SELECT EXISTS(SELECT FROM crest.owner_external_match_actions m WHERE m.business_id=business AND m.envelope_id=envelope AND m.action_kind='match' AND NOT EXISTS(SELECT FROM crest.owner_external_match_actions released WHERE(released.business_id,released.target_match_id)=(m.business_id,m.id))) INTO source_match;
 SELECT EXISTS(SELECT FROM crest.owner_external_alias_actions a WHERE a.business_id=business AND a.canonical_envelope_id=envelope AND a.action_kind='link' AND NOT EXISTS(SELECT FROM crest.owner_external_alias_actions released WHERE(released.business_id,released.target_link_id)=(a.business_id,a.id))) INTO incoming;
 IF source->'reviewNeeded'='false'::jsonb AND active.id IS NULL AND NOT source_match AND NOT incoming THEN
  FOR selected IN SELECT e.id,r.id AS revision_id FROM crest.owner_external_envelopes e JOIN LATERAL(SELECT v.id,v.content FROM crest.owner_external_evidence_revisions v WHERE v.business_id=e.business_id AND v.envelope_id=e.id ORDER BY v.sequence DESC LIMIT 1)r ON true
   WHERE e.business_id=business AND e.channel_id=(source->'channel'->>'channelId')::uuid AND e.id<>envelope AND r.content->>'externalOn'=source->'receipt'->'content'->>'externalOn' AND r.content->>'signedCents'=source->'receipt'->'content'->>'signedCents' AND r.content->>'providerStatus'='confirmed'
   AND NOT EXISTS(SELECT FROM crest.owner_external_alias_actions a WHERE a.business_id=business AND a.alias_envelope_id=e.id AND a.action_kind='link' AND NOT EXISTS(SELECT FROM crest.owner_external_alias_actions released WHERE(released.business_id,released.target_link_id)=(a.business_id,a.id))) ORDER BY e.id LIMIT 1001
  LOOP
   counted:=counted+1;IF counted>1000 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='OWNER_EXTERNAL_ALIAS_SOURCE_LIMIT';END IF;
   BEGIN proof:=crest_private.owner_external_alias_source_proof(business,envelope,(source->'reference'->>'revisionId')::uuid,selected.id,selected.revision_id);
   EXCEPTION WHEN check_violation THEN IF SQLERRM<>'OWNER_EXTERNAL_ALIAS_SOURCE_REQUIRED' THEN RAISE;END IF;CONTINUE;END;
   other:=crest_private.owner_external_evidence_snapshot(business,selected.revision_id);candidates:=candidates||jsonb_build_array(jsonb_build_object('snapshot',other,'proof',proof));
  END LOOP;
 END IF;
 FOR selected IN SELECT a.id FROM crest.owner_external_alias_actions a WHERE a.business_id=business AND a.alias_envelope_id=envelope ORDER BY a.sequence LIMIT 10001 LOOP
  IF jsonb_array_length(history)>=10000 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='OWNER_EXTERNAL_ALIAS_SOURCE_LIMIT';END IF;
  history:=history||jsonb_build_array(crest_private.owner_external_alias_action_receipt(business,selected.id));
 END LOOP;
 result:=jsonb_build_object('schemaVersion',1,'state','workspace','businessId',business,'source',source,'sourceActiveMatch',source_match,'sourceHasIncomingAliases',incoming,'candidates',candidates,'history',history,'activeLink',CASE WHEN active.id IS NULL THEN NULL ELSE crest_private.owner_external_alias_action_receipt(business,active.id) END,'activeCanonicalSnapshot',canonical,'aliasSequence',alias_sequence::text);
 IF octet_length(result::text)>6291456 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='OWNER_EXTERNAL_ALIAS_SOURCE_LIMIT';END IF;
 RETURN result;
END $workspace$;
REVOKE ALL ON FUNCTION crest_private.owner_external_alias_workspace_data(uuid,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.owner_external_alias_workspace_data(uuid,uuid) TO crest_finance_account_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.read_fictional_owner_external_alias_workspace(
 credential_hash bytea,expected_session uuid,expected_actor uuid,expected_issuer text,expected_subject uuid,expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,requested_envelope uuid
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $read$
DECLARE result jsonb;
BEGIN
 IF requested_envelope IS NULL THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_EXTERNAL_ALIAS_INPUT_REQUIRED';END IF;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);PERFORM set_config('crest.business_id',requested_business::text,true);
 PERFORM id FROM crest_private.finance_controls WHERE business_id=requested_business FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='FINANCE_ACCOUNT_SETUP_REQUIRED';END IF;
 result:=crest_private.owner_external_alias_workspace_data(requested_business,requested_envelope);
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 RETURN result;
END $read$;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_owner_external_alias_workspace(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;

-- END planning/proposals/owner_external_alias163_workspace.sql

-- BEGIN planning/proposals/owner_custody_interval163_aliases.sql
-- Held wire5 includes every retained alias action in the source fingerprint.
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.owner_custody_interval_alias_inventory_data(business uuid,channel uuid,from_exclusive date,through_on date) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $aliases$
DECLARE result jsonb;selected record;actions jsonb:='[]';alias_sequence bigint;
BEGIN
 result:=crest_private.owner_custody_interval_opening_inventory_data(business,channel,from_exclusive,through_on)-'sourceInventorySha256';
 SELECT coalesce(max(sequence),0) INTO alias_sequence FROM crest.owner_external_alias_actions WHERE business_id=business;
 FOR selected IN SELECT a.id FROM crest.owner_external_alias_actions a JOIN crest.owner_external_envelopes e ON(e.business_id,e.id)=(a.business_id,a.alias_envelope_id)
 WHERE a.business_id=business AND e.channel_id=channel ORDER BY a.sequence LIMIT 10001 LOOP
  IF jsonb_array_length(actions)>=10000 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='OWNER_EXTERNAL_ALIAS_SOURCE_LIMIT';END IF;
  actions:=actions||jsonb_build_array(crest_private.owner_external_alias_action_receipt(business,selected.id));
 END LOOP;
 result:=result||jsonb_build_object('schemaVersion',5,'aliasActions',actions,'aliasSequence',alias_sequence::text,'aliasSourceRead',true);
 IF octet_length(result::text)>6291456 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='OWNER_EXTERNAL_ALIAS_SOURCE_LIMIT';END IF;
 RETURN result||jsonb_build_object('sourceInventorySha256',encode(sha256(convert_to(result::text,'UTF8')),'hex'));
END $aliases$;
REVOKE ALL ON FUNCTION crest_private.owner_custody_interval_alias_inventory_data(uuid,uuid,date,date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.owner_custody_interval_alias_inventory_data(uuid,uuid,date,date) TO crest_finance_account_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.read_fictional_owner_custody_interval_alias_inventory(
 credential_hash bytea,expected_session uuid,expected_actor uuid,expected_issuer text,expected_subject uuid,expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,
 requested_channel uuid,from_exclusive date,through_on date
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $read$
DECLARE result jsonb;
BEGIN
 IF requested_channel IS NULL OR from_exclusive IS NULL OR through_on IS NULL OR from_exclusive>=through_on OR from_exclusive<DATE '0001-01-01' OR through_on>DATE '9999-12-31' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_CUSTODY_INTERVAL_WINDOW_REQUIRED';END IF;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);PERFORM set_config('crest.business_id',requested_business::text,true);
 PERFORM id FROM crest_private.finance_controls WHERE business_id=requested_business FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='FINANCE_ACCOUNT_SETUP_REQUIRED';END IF;
 result:=crest_private.owner_custody_interval_alias_inventory_data(requested_business,requested_channel,from_exclusive,through_on);
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 RETURN result;
END $read$;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_owner_custody_interval_alias_inventory(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,date,date) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;

-- END planning/proposals/owner_custody_interval163_aliases.sql

-- BEGIN planning/proposals/owner_external_alias163_identity.sql
-- Held163. Explicit original-bound identity resolution; not normal match admission.
-- Historical verification uses a retained alias watermark, never today's links.
RESET ROLE;
DO $baseline$ BEGIN
 IF (SELECT count(*) FROM supabase_migrations.schema_migrations)<>162
 OR to_regclass('crest.owner_external_alias_actions') IS NULL
 OR to_regprocedure('crest_private.owner_external_match_identity_modes(uuid,uuid,uuid,jsonb)') IS NULL
 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_EXTERNAL_ALIAS_IDENTITY_BASE_REQUIRED';END IF;
END $baseline$;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.owner_external_alias_identity_modes(
 business uuid,envelope uuid,revision uuid,component jsonb,alias_sequence bigint,link_ids uuid[],require_current boolean
) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $identity$
DECLARE modes jsonb;root crest.owner_external_envelopes;r crest.owner_external_evidence_revisions;v crest.money_channel_versions;
 a crest.owner_external_alias_actions;source crest.owner_external_envelopes;e crest.external_money_evidence;link uuid;latest bigint;receipt_ok boolean;fee_ok boolean;originals jsonb:='[]';
BEGIN
 IF nullif(current_setting('crest.business_id',true),'')::uuid IS DISTINCT FROM business THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_EXTERNAL_ALIAS_IDENTITY_SCOPE_REQUIRED';END IF;
 SELECT coalesce(max(sequence),0) INTO latest FROM crest.owner_external_alias_actions WHERE business_id=business;
 IF alias_sequence IS NULL OR alias_sequence<0 OR alias_sequence>latest OR require_current IS NULL OR link_ids IS NULL OR cardinality(link_ids)>1000
 OR EXISTS(SELECT FROM unnest(link_ids) id WHERE id IS NULL) OR (SELECT count(DISTINCT id) FROM unnest(link_ids) id)<>cardinality(link_ids)
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_EXTERNAL_ALIAS_IDENTITY_INPUT_REQUIRED';END IF;
 IF require_current AND alias_sequence<>latest THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='OWNER_EXTERNAL_ALIAS_IDENTITY_SOURCE_CHANGED';END IF;
 SELECT * INTO STRICT root FROM crest.owner_external_envelopes WHERE(business_id,id)=(business,envelope);
 SELECT * INTO STRICT r FROM crest.owner_external_evidence_revisions WHERE(business_id,envelope_id,id)=(business,envelope,revision);
 SELECT * INTO STRICT v FROM crest.money_channel_versions WHERE(business_id,id)=(business,r.channel_version_id);
 IF require_current AND revision IS DISTINCT FROM(SELECT id FROM crest.owner_external_evidence_revisions WHERE business_id=business AND envelope_id=envelope ORDER BY sequence DESC LIMIT 1)
 THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='OWNER_EXTERNAL_ALIAS_IDENTITY_SOURCE_CHANGED';END IF;
 -- An observation linked away cannot be a canonical match root at this watermark.
 IF EXISTS(SELECT FROM crest.owner_external_alias_actions x WHERE x.business_id=business AND x.alias_envelope_id=envelope AND x.action_kind='link' AND x.sequence<=alias_sequence
 AND NOT EXISTS(SELECT FROM crest.owner_external_alias_actions released WHERE(released.business_id,released.target_link_id)=(x.business_id,x.id) AND released.sequence<=alias_sequence))
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_EXTERNAL_ALIAS_IDENTITY_ROOT_REQUIRED';END IF;
 modes:=crest_private.owner_external_match_identity_modes(business,envelope,revision,component);
 receipt_ok:=(modes->>'receiptIdentityCompatible')::boolean;fee_ok:=(modes->>'feeIdentityCompatible')::boolean;
 IF component->>'evidenceId' IS NOT NULL THEN SELECT * INTO STRICT e FROM crest.external_money_evidence WHERE(business_id,id)=(business,(component->>'evidenceId')::uuid);END IF;
 FOREACH link IN ARRAY link_ids LOOP
  SELECT * INTO a FROM crest.owner_external_alias_actions WHERE(business_id,id)=(business,link);
  IF NOT FOUND OR a.action_kind<>'link' OR a.sequence>alias_sequence OR(a.canonical_envelope_id,a.canonical_revision_id) IS DISTINCT FROM(envelope,revision)
  OR EXISTS(SELECT FROM crest.owner_external_alias_actions released WHERE(released.business_id,released.target_link_id)=(business,a.id) AND released.sequence<=alias_sequence)
  THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_EXTERNAL_ALIAS_IDENTITY_LINK_REQUIRED';END IF;
  IF require_current AND a.alias_revision_id IS DISTINCT FROM(SELECT id FROM crest.owner_external_evidence_revisions WHERE business_id=business AND envelope_id=a.alias_envelope_id ORDER BY sequence DESC LIMIT 1)
  THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='OWNER_EXTERNAL_ALIAS_IDENTITY_SOURCE_CHANGED';END IF;
  IF EXISTS(SELECT FROM crest.owner_external_alias_actions x WHERE x.business_id=business AND x.canonical_envelope_id=a.alias_envelope_id AND x.action_kind='link' AND x.sequence<=alias_sequence
   AND NOT EXISTS(SELECT FROM crest.owner_external_alias_actions released WHERE(released.business_id,released.target_link_id)=(business,x.id) AND released.sequence<=alias_sequence))
  THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_EXTERNAL_ALIAS_IDENTITY_ROOT_REQUIRED';END IF;
  -- Revalidate immutable source, operation and audit, not a fuzzy identity match.
  originals:=originals||jsonb_build_array(crest_private.owner_external_alias_action_receipt(business,a.id));
  SELECT * INTO STRICT source FROM crest.owner_external_envelopes WHERE(business_id,id)=(business,a.alias_envelope_id);
  IF component->>'evidenceId' IS NOT NULL THEN
   receipt_ok:=receipt_ok OR (e.provider_namespace,e.external_account_id,e.id_namespace,e.external_id,e.confirmed_on)
    IS NOT DISTINCT FROM(v.provider_namespace,v.account_id,source.id_namespace,source.external_id,(r.content->>'externalOn')::date);
  END IF;
  IF component->'feeIdentity' IS NOT NULL THEN
   fee_ok:=fee_ok OR (component->'feeIdentity'->>'namespace',component->'feeIdentity'->>'id') IS NOT DISTINCT FROM(source.id_namespace,source.external_id);
  END IF;
 END LOOP;
 RETURN jsonb_build_object('aliasSequence',alias_sequence::text,'receiptIdentityCompatible',receipt_ok,'feeIdentityCompatible',fee_ok,'originalLinks',originals);
END $identity$;
REVOKE ALL ON FUNCTION crest_private.owner_external_alias_identity_modes(uuid,uuid,uuid,jsonb,bigint,uuid[],boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.owner_external_alias_identity_modes(uuid,uuid,uuid,jsonb,bigint,uuid[],boolean) TO crest_finance_account_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;

-- END planning/proposals/owner_external_alias163_identity.sql

-- BEGIN planning/proposals/owner_external_alias163_matching.sql
-- Held163 versioned original-bound alternate identity match admission.
RESET ROLE;
DO $baseline$ BEGIN
 IF(SELECT count(*) FROM supabase_migrations.schema_migrations)<>162 OR to_regprocedure('crest_private.owner_external_alias_identity_modes(uuid,uuid,uuid,jsonb,bigint,uuid[],boolean)') IS NULL THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_EXTERNAL_ALIAS_MATCH_BASE_REQUIRED';END IF;
 IF (SELECT encode(sha256(convert_to(prosrc,'UTF8')),'hex') FROM pg_proc WHERE oid='crest_private.owner_external_match_review(uuid,uuid,uuid,bigint,jsonb)'::regprocedure) IS DISTINCT FROM 'a6d711b3279d050c442749c623f32ddd15aa13557849bbe7216745416d87a78f' THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_EXTERNAL_ALIAS_MATCH_BASE_REQUIRED';END IF;
 IF (SELECT encode(sha256(convert_to(prosrc,'UTF8')),'hex') FROM pg_proc WHERE oid='crest_private.owner_external_match_action_receipt(uuid,uuid)'::regprocedure) IS DISTINCT FROM 'aa68b24f9caeb053dbdfdb34f3536877c7f529a6408279cf07cd1dc33dc17c8a' THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_EXTERNAL_ALIAS_MATCH_BASE_REQUIRED';END IF;
 IF (SELECT encode(sha256(convert_to(prosrc,'UTF8')),'hex') FROM pg_proc WHERE oid='crest_commands.save_fictional_owner_external_match(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,jsonb)'::regprocedure) IS DISTINCT FROM '50b64b03da1d5661f7320555bd75d2c76a4674daad37863b629e43f95892fbb7' THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_EXTERNAL_ALIAS_MATCH_BASE_REQUIRED';END IF;
END $baseline$;
SET LOCAL ROLE crest_schema_owner;
ALTER POLICY external_match_operation_claim ON crest_private.operations
 WITH CHECK(command_type IN('finance.owner.external_match.save','finance.owner.external_match.release','finance.owner.external_match.retire')
 AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid
 AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND created_by=actor_id AND state='pending'
 AND (CASE WHEN command_type='finance.owner.external_match.save' THEN schema_version IN(2,3) ELSE schema_version=1 END) AND origin='manual' AND import_row_id IS NULL);
ALTER FUNCTION crest_private.owner_external_match_body(jsonb) RENAME TO owner_external_match_body_pre_alias163;
CREATE FUNCTION crest_private.owner_external_match_body(body jsonb) RETURNS jsonb
LANGUAGE plpgsql IMMUTABLE SET search_path=pg_catalog,pg_temp AS $body$
DECLARE original jsonb;review jsonb;links jsonb;
BEGIN
 IF NOT(body?'aliasReview') THEN RETURN crest_private.owner_external_match_body_pre_alias163(body);END IF;
 original:=crest_private.owner_external_match_body_pre_alias163(body-'aliasReview');review:=body->'aliasReview';
 IF jsonb_typeof(review) IS DISTINCT FROM 'object' OR NOT review?&ARRAY['sequence','linkIds'] OR review-ARRAY['sequence','linkIds']<>'{}'::jsonb
 OR octet_length(body::text)>393216 OR jsonb_array_length(body->'slices')=0 OR jsonb_typeof(review->'sequence') IS DISTINCT FROM 'string' OR review->>'sequence'!~'^[1-9][0-9]{0,18}$'
 OR jsonb_typeof(review->'linkIds') IS DISTINCT FROM 'array' OR jsonb_array_length(review->'linkIds') NOT BETWEEN 1 AND 1000
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_EXTERNAL_MATCH_INPUT_REQUIRED';END IF;
 IF (review->>'sequence')::numeric>9223372036854775807 OR EXISTS(SELECT FROM jsonb_array_elements(review->'linkIds') x WHERE jsonb_typeof(x) IS DISTINCT FROM 'string' OR x#>>'{}'!~'^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$')
 OR (SELECT count(DISTINCT x) FROM jsonb_array_elements(review->'linkIds') x)<>jsonb_array_length(review->'linkIds') THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_EXTERNAL_MATCH_INPUT_REQUIRED';END IF;
 SELECT jsonb_agg(x ORDER BY x#>>'{}') INTO links FROM jsonb_array_elements(review->'linkIds') x;
 RETURN original||jsonb_build_object('aliasReview',jsonb_build_object('sequence',review->>'sequence','linkIds',links));
END $body$;
REVOKE ALL ON FUNCTION crest_private.owner_external_match_body(jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.owner_external_match_body(jsonb) TO crest_finance_account_owner,crest_finance_integrity_owner;
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE OR REPLACE FUNCTION crest_private.owner_external_match_review(requested_business uuid,envelope uuid,revision uuid,claim_sequence bigint,body jsonb) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $review$
DECLARE root crest.owner_external_envelopes;r crest.owner_external_evidence_revisions;v crest.money_channel_versions;item jsonb;allocation jsonb;component jsonb;evidence crest.external_money_evidence;
 identity_modes jsonb;a_start numeric;c_start numeric;amount numeric;a_end numeric;c_end numeric;total numeric;business numeric:=0;personal numeric:=0;custody numeric:=0;funding numeric:=0;signed numeric;
BEGIN
 body:=crest_private.owner_external_match_body(body);
 SELECT * INTO STRICT root FROM crest.owner_external_envelopes WHERE(business_id,id)=(requested_business,envelope);
 SELECT * INTO STRICT r FROM crest.owner_external_evidence_revisions WHERE(business_id,envelope_id,id)=(requested_business,envelope,revision);
 SELECT * INTO STRICT v FROM crest.money_channel_versions WHERE(business_id,id)=(requested_business,r.channel_version_id);
 IF root.channel_id<>v.channel_id OR v.ownership_scope<>'mixed_personal' OR(body->>'envelopeId')::uuid<>envelope OR(body->>'revisionId')::uuid<>revision
 OR r.content->>'providerStatus'<>'confirmed' OR EXISTS(SELECT FROM jsonb_array_elements(r.content->'allocations')a WHERE a->>'scope'='unknown')
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_EXTERNAL_MATCH_REVIEW_REQUIRED';END IF;
 IF EXISTS(SELECT FROM crest.owner_external_match_actions a WHERE a.business_id=requested_business AND a.envelope_id=envelope AND a.action_kind='match' AND a.sequence<claim_sequence
  AND NOT EXISTS(SELECT FROM crest.owner_external_match_actions released WHERE(released.business_id,released.target_match_id)=(a.business_id,a.id) AND released.sequence<claim_sequence))
 THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='OWNER_EXTERNAL_MATCH_ACTIVE_REQUIRED';END IF;
 FOR item IN SELECT value FROM jsonb_array_elements(body->'slices') LOOP
  SELECT value INTO allocation FROM jsonb_array_elements(r.content->'allocations') WHERE value->>'id'=item->>'allocationId';
  IF allocation IS NULL OR allocation->>'scope'<>'business' THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_EXTERNAL_MATCH_BUSINESS_REQUIRED';END IF;
  component:=crest_private.owner_external_match_component(requested_business,item->>'componentKind',(item->>'componentId')::uuid);
  IF(component->>'channelId',component->>'ownerId',component->>'accountId') IS DISTINCT FROM(v.channel_id::text,v.owner_actor_id::text,v.account_id::text)
  OR sign((component->>'signedCents')::numeric)<>sign((allocation->>'signedCents')::numeric)
  THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_EXTERNAL_MATCH_SCOPE_REQUIRED';END IF;
  IF body?'aliasReview' THEN
   identity_modes:=crest_private.owner_external_alias_identity_modes(requested_business,envelope,revision,component,(body->'aliasReview'->>'sequence')::bigint,ARRAY(SELECT jsonb_array_elements_text(body->'aliasReview'->'linkIds')::uuid),false);
  ELSE identity_modes:=crest_private.owner_external_match_identity_modes(requested_business,envelope,revision,component);END IF;
  IF item->>'componentKind'='receipt_fee' AND NOT EXISTS(SELECT FROM jsonb_array_elements(body->'slices')selected WHERE selected->>'componentKind'='receipt_gross' AND selected->>'componentId'=component->>'receiptId') THEN
   IF identity_modes->>'feeIdentityCompatible'<>'true' THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_EXTERNAL_MATCH_IDENTITY_REQUIRED';END IF;
  ELSE
   IF identity_modes->>'receiptIdentityCompatible'<>'true' THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_EXTERNAL_MATCH_IDENTITY_REQUIRED';END IF;
  END IF;
  IF crest_private.owner_external_match_family_blocked(requested_business,component,claim_sequence)
   OR EXISTS(SELECT FROM jsonb_array_elements(body->'slices')selected
    CROSS JOIN LATERAL(SELECT crest_private.owner_external_match_component(requested_business,selected->>'componentKind',(selected->>'componentId')::uuid) AS source)s
    WHERE s.source->>'receiptId'=component->>'receiptId' AND s.source->>'receiptBasis'<>component->>'receiptBasis')
  THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='OWNER_EXTERNAL_MATCH_RECEIPT_BASIS_REQUIRED';END IF;
  a_start:=(item->>'allocationOffsetCents')::numeric;c_start:=(item->>'componentOffsetCents')::numeric;amount:=(item->>'cents')::numeric;a_end:=a_start+amount;c_end:=c_start+amount;
  IF item->>'componentKind'='custody_movement' AND EXISTS(SELECT FROM crest_private.operations op WHERE(op.business_id,op.operation_id)=(requested_business,(body->'reference'->>'operationId')::uuid) AND op.schema_version IN(2,3)) AND crest_private.owner_external_match_corrected_ranges(requested_business,(item->>'componentId')::uuid,(body->>'expectedFinanceSequence')::bigint)&&int8multirange(int8range(c_start::bigint,c_end::bigint,'[)')) THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='OWNER_EXTERNAL_MATCH_CORRECTED_SOURCE_REQUIRED';END IF;
  IF a_end>abs((allocation->>'signedCents')::numeric) OR c_end>abs((component->>'signedCents')::numeric)
  THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_EXTERNAL_MATCH_CAPACITY_REQUIRED';END IF;
  IF EXISTS(SELECT FROM crest.owner_external_match_actions a CROSS JOIN LATERAL jsonb_array_elements(a.body->'slices')used WHERE a.business_id=requested_business AND a.action_kind='match' AND a.sequence<claim_sequence
   AND a.body @> jsonb_build_object('slices',jsonb_build_array(jsonb_build_object('componentKind',item->>'componentKind','componentId',item->>'componentId')))
   AND used->>'componentKind'=item->>'componentKind' AND used->>'componentId'=item->>'componentId'
   AND (used->>'componentOffsetCents')::numeric<c_end AND (used->>'componentOffsetCents')::numeric+(used->>'cents')::numeric>c_start
   AND NOT EXISTS(SELECT FROM crest.owner_external_match_actions released WHERE(released.business_id,released.target_match_id)=(a.business_id,a.id) AND released.sequence<claim_sequence))
  THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='OWNER_EXTERNAL_MATCH_CAPACITY_REQUIRED';END IF;
  signed:=sign((allocation->>'signedCents')::numeric)*amount;
  IF item->>'componentKind'='personal_funding' THEN funding:=funding+signed;ELSE custody:=custody+signed;END IF;
 END LOOP;
 IF EXISTS(SELECT FROM jsonb_array_elements(body->'slices')WITH ORDINALITY a(item,n) CROSS JOIN jsonb_array_elements(body->'slices')WITH ORDINALITY b(item,n) WHERE a.n<b.n AND(
  (a.item->>'allocationId'=b.item->>'allocationId' AND(a.item->>'allocationOffsetCents')::numeric<(b.item->>'allocationOffsetCents')::numeric+(b.item->>'cents')::numeric AND(b.item->>'allocationOffsetCents')::numeric<(a.item->>'allocationOffsetCents')::numeric+(a.item->>'cents')::numeric)
  OR(a.item->>'componentKind'=b.item->>'componentKind' AND a.item->>'componentId'=b.item->>'componentId' AND(a.item->>'componentOffsetCents')::numeric<(b.item->>'componentOffsetCents')::numeric+(b.item->>'cents')::numeric AND(b.item->>'componentOffsetCents')::numeric<(a.item->>'componentOffsetCents')::numeric+(a.item->>'cents')::numeric)))
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_EXTERNAL_MATCH_OVERLAP_REQUIRED';END IF;
 FOR allocation IN SELECT value FROM jsonb_array_elements(r.content->'allocations') LOOP
  IF allocation->>'scope'='business' THEN
   SELECT coalesce(sum((value->>'cents')::numeric),0) INTO total FROM jsonb_array_elements(body->'slices') WHERE value->>'allocationId'=allocation->>'id';
   IF total<>abs((allocation->>'signedCents')::numeric) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_EXTERNAL_MATCH_COMPLETE_REQUIRED';END IF;
   business:=business+(allocation->>'signedCents')::numeric;
  ELSE personal:=personal+(allocation->>'signedCents')::numeric;END IF;
 END LOOP;
 IF custody+funding<>business OR business+personal<>(r.content->>'signedCents')::numeric THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_EXTERNAL_MATCH_BRIDGE_REQUIRED';END IF;
 RETURN jsonb_build_object('businessCents',business::text,'custodyExternalCents',custody::text,'personalFundingExternalCents',funding::text,'excludedPersonalCents',personal::text);
END $review$;
CREATE OR REPLACE FUNCTION crest_private.owner_external_match_action_receipt(requested_business uuid,requested_action uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $verify$
DECLARE a crest.owner_external_match_actions;target crest.owner_external_match_actions;op record;expected jsonb;proof jsonb;command text;audit_action text;
BEGIN
 SELECT * INTO STRICT a FROM crest.owner_external_match_actions WHERE(business_id,id)=(requested_business,requested_action);
 IF a.sequence<>(SELECT count(*) FROM crest.owner_external_match_actions WHERE business_id=a.business_id AND sequence<=a.sequence) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_EXTERNAL_MATCH_ORDER_REQUIRED';END IF;
 SELECT command_type,state,schema_version,result_schema_version,result,actor_id,created_by,origin,import_row_id,payload_hash,recovery_epoch INTO STRICT op FROM crest_private.operations WHERE(business_id,operation_id)=(a.business_id,a.operation_id);
 IF a.action_kind='match' THEN
  IF a.body IS DISTINCT FROM crest_private.owner_external_match_body(a.body) OR(a.body->'reference'->>'operationId',a.body->'reference'->>'recoveryEpoch',a.body->'reference'->>'matchId') IS DISTINCT FROM(a.operation_id::text,a.recovery_epoch::text,a.id::text)
  THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_EXTERNAL_MATCH_INPUT_REQUIRED';END IF;
  proof:=crest_private.owner_external_match_review(a.business_id,a.envelope_id,a.revision_id,a.sequence,a.body);command:='finance.owner.external_match.save';audit_action:='record';
 ELSE
  SELECT * INTO STRICT target FROM crest.owner_external_match_actions WHERE(business_id,id)=(a.business_id,a.target_match_id);
  IF target.action_kind<>'match' OR target.sequence>=a.sequence OR(a.envelope_id,a.revision_id) IS DISTINCT FROM(target.envelope_id,target.revision_id)
  OR a.body IS DISTINCT FROM jsonb_build_object('reference',jsonb_build_object('operationId',a.operation_id,'recoveryEpoch',a.recovery_epoch,'releaseId',a.id),'matchId',target.id,'reason',a.body->>'reason')
  OR a.body->>'reason' IS NULL OR char_length(a.body->>'reason') NOT BETWEEN 1 AND 1000 OR a.body->>'reason'<>btrim(a.body->>'reason') OR a.body->>'reason'~'[[:cntrl:]]'
  THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_EXTERNAL_MATCH_RELEASE_REQUIRED';END IF;
  proof:='{}';command:='finance.owner.external_match.release';audit_action:='release';
 END IF;
 expected:=jsonb_build_object('schemaVersion',1,'businessId',a.business_id,'actionId',a.id,'actionKind',a.action_kind,'sequence',a.sequence::text,'operationId',a.operation_id,'recoveryEpoch',a.recovery_epoch,'envelopeId',a.envelope_id,'revisionId',a.revision_id,'targetMatchId',a.target_match_id,'body',a.body,'totals',proof);
 IF(op.schema_version<>1 AND(a.action_kind<>'match' OR op.schema_version NOT IN(2,3))) OR (a.action_kind='match' AND (a.body?'aliasReview') IS DISTINCT FROM (op.schema_version=3)) OR(op.command_type,op.state,op.schema_version,op.result_schema_version,op.actor_id,op.created_by,op.origin,op.recovery_epoch) IS DISTINCT FROM(command,'committed'::text,op.schema_version,1,a.created_by,a.created_by,'manual'::text,a.recovery_epoch)
 OR op.import_row_id IS NOT NULL OR op.result IS DISTINCT FROM expected OR op.payload_hash<>encode(sha256(convert_to(jsonb_build_array(command,op.schema_version,a.business_id,a.created_by,a.recovery_epoch,a.body)::text,'UTF8')),'hex')
 OR EXISTS(SELECT FROM crest.atomic_finance_groups WHERE business_id=a.business_id AND operation_id=a.operation_id)
 OR NOT EXISTS(SELECT FROM crest_private.audit_events e WHERE(e.business_id,e.operation_id,e.actor_id,e.created_by,e.entity_kind,e.entity_id,e.entity_version,e.action,e.reason,e.origin)=(a.business_id,a.operation_id,a.created_by,a.created_by,'owner_external_match_actions',a.id,1,audit_action,a.body->>'reason','manual') AND e.import_row_id IS NULL AND e.delta=jsonb_build_object('schemaVersion',1,'before',NULL,'after',expected))
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_EXTERNAL_MATCH_AUDIT_REQUIRED';END IF;
 RETURN expected;
END $verify$;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE OR REPLACE FUNCTION crest_commands.save_fictional_owner_external_match(
 credential_hash bytea,expected_session uuid,expected_actor uuid,expected_issuer text,expected_subject uuid,expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,expected_epoch uuid,body jsonb
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $save$
DECLARE operation uuid;match uuid;envelope uuid;revision uuid;claimed uuid;digest text;prior crest_private.operations;sequence bigint;proof jsonb;receipt jsonb;finance_sequence bigint;operation_schema integer;item jsonb;component jsonb;
BEGIN
 body:=crest_private.owner_external_match_body(body);operation_schema:=CASE WHEN body?'aliasReview' THEN 3 ELSE 2 END;operation:=(body->'reference'->>'operationId')::uuid;match:=(body->'reference'->>'matchId')::uuid;envelope:=(body->>'envelopeId')::uuid;revision:=(body->>'revisionId')::uuid;
 IF expected_epoch IS NULL OR(body->'reference'->>'recoveryEpoch')::uuid<>expected_epoch THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_EXTERNAL_MATCH_INPUT_REQUIRED';END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 PERFORM set_config('crest.business_id',requested_business::text,true),set_config('crest.actor_id',expected_actor::text,true),set_config('crest.operation_id',operation::text,true);
 digest:=encode(sha256(convert_to(jsonb_build_array('finance.owner.external_match.save',operation_schema,requested_business,expected_actor,expected_epoch,body)::text,'UTF8')),'hex');
 INSERT INTO crest_private.operations(business_id,operation_id,actor_id,command_type,schema_version,recovery_epoch,payload_hash,created_by,origin)
 VALUES(requested_business,operation,expected_actor,'finance.owner.external_match.save',operation_schema,expected_epoch,digest,expected_actor,'manual') ON CONFLICT(business_id,operation_id) DO NOTHING RETURNING id INTO claimed;
 IF claimed IS NULL THEN
  SELECT * INTO prior FROM crest_private.operations WHERE(business_id,operation_id)=(requested_business,operation);
  IF prior.schema_version=1 AND prior.command_type='finance.owner.external_match.save' THEN digest:=encode(sha256(convert_to(jsonb_build_array('finance.owner.external_match.save',1,requested_business,expected_actor,expected_epoch,body)::text,'UTF8')),'hex');END IF;
  IF NOT FOUND OR prior.command_type<>'finance.owner.external_match.save' OR prior.schema_version NOT IN(1,2,3) OR prior.actor_id<>expected_actor OR prior.state<>'committed' OR(prior.recovery_epoch,prior.payload_hash) IS DISTINCT FROM(expected_epoch,digest) THEN RETURN jsonb_build_object('state','conflict','reason','operation');END IF;
  RETURN jsonb_build_object('state','committed','receipt',prior.result);
 END IF;
 PERFORM id FROM crest_private.finance_controls WHERE business_id=requested_business FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='FINANCE_ACCOUNT_SETUP_REQUIRED';END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 SELECT coalesce(max(commit_sequence),0) INTO finance_sequence FROM crest.atomic_finance_groups WHERE business_id=requested_business;
 IF finance_sequence<>(body->>'expectedFinanceSequence')::bigint OR revision IS DISTINCT FROM(SELECT r.id FROM crest.owner_external_evidence_revisions r WHERE r.business_id=requested_business AND r.envelope_id=envelope ORDER BY r.sequence DESC LIMIT 1)
 THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='OWNER_EXTERNAL_MATCH_SOURCE_CHANGED';END IF;
 SELECT coalesce(max(a.sequence),0)+1 INTO sequence FROM crest.owner_external_match_actions a WHERE business_id=requested_business;
 IF body?'aliasReview' THEN
  FOR item IN SELECT value FROM jsonb_array_elements(body->'slices') LOOP
   component:=crest_private.owner_external_match_component(requested_business,item->>'componentKind',(item->>'componentId')::uuid);
   PERFORM crest_private.owner_external_alias_identity_modes(requested_business,envelope,revision,component,(body->'aliasReview'->>'sequence')::bigint,ARRAY(SELECT jsonb_array_elements_text(body->'aliasReview'->'linkIds')::uuid),true);
  END LOOP;
 END IF;
 proof:=crest_private.owner_external_match_review(requested_business,envelope,revision,sequence,body);
 INSERT INTO crest.owner_external_match_actions(id,business_id,action_kind,sequence,envelope_id,revision_id,body,operation_id,recovery_epoch,created_by) VALUES(match,requested_business,'match',sequence,envelope,revision,body,operation,expected_epoch,expected_actor);
 receipt:=jsonb_build_object('schemaVersion',1,'businessId',requested_business,'actionId',match,'actionKind','match','sequence',sequence::text,'operationId',operation,'recoveryEpoch',expected_epoch,'envelopeId',envelope,'revisionId',revision,'targetMatchId',NULL,'body',body,'totals',proof);
 INSERT INTO crest_private.audit_events(business_id,operation_id,actor_id,created_by,entity_kind,entity_id,entity_version,action,reason,delta,origin)
 VALUES(requested_business,operation,expected_actor,expected_actor,'owner_external_match_actions',match,1,'record',body->>'reason',jsonb_build_object('schemaVersion',1,'before',NULL,'after',receipt),'manual');
 UPDATE crest_private.operations SET state='committed',result_schema_version=1,result=receipt WHERE(business_id,operation_id)=(requested_business,operation);
 RETURN jsonb_build_object('state','committed','receipt',receipt);
END $save$;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_private.fence_owner_external_alias_match_identity() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $fence$
DECLARE item jsonb;component jsonb;
BEGIN
 PERFORM id FROM crest_private.finance_controls WHERE business_id=NEW.business_id FOR UPDATE;
 IF NEW.action_kind='match' AND NEW.body?'aliasReview' THEN
  PERFORM crest_private.owner_external_match_body(NEW.body);
  FOR item IN SELECT value FROM jsonb_array_elements(NEW.body->'slices') LOOP
   component:=crest_private.owner_external_match_component(NEW.business_id,item->>'componentKind',(item->>'componentId')::uuid);
   PERFORM crest_private.owner_external_alias_identity_modes(NEW.business_id,NEW.envelope_id,NEW.revision_id,component,(NEW.body->'aliasReview'->>'sequence')::bigint,ARRAY(SELECT jsonb_array_elements_text(NEW.body->'aliasReview'->'linkIds')::uuid),true);
  END LOOP;
 END IF;
 RETURN NEW;
END $fence$;
REVOKE ALL ON FUNCTION crest_private.fence_owner_external_alias_match_identity() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.fence_owner_external_alias_match_identity() TO crest_schema_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_account_owner;
SET LOCAL ROLE crest_schema_owner;
CREATE TRIGGER owner_external_alias_match_identity_fence BEFORE INSERT ON crest.owner_external_match_actions FOR EACH ROW EXECUTE FUNCTION crest_private.fence_owner_external_alias_match_identity();
RESET ROLE;

-- END planning/proposals/owner_external_alias163_matching.sql

-- BEGIN planning/proposals/owner_external_alias163_match_workspace.sql
-- Held163 alias-aware matching workspace. Existing correction reader is retained.
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
ALTER FUNCTION crest_private.owner_external_match_workspace_data(uuid,uuid,date,date) RENAME TO owner_external_match_workspace_pre_alias163;
CREATE FUNCTION crest_private.owner_external_match_workspace_data(business uuid,envelope uuid,from_on date,through_on date) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $workspace$
DECLARE result jsonb;selected record;link_ids uuid[]:='{}';alias_sequence bigint;state jsonb;source jsonb;modes jsonb;states jsonb:='[]';linked_away boolean;affected boolean:=false;part jsonb;bound_ids uuid[];canonical_revision uuid;
BEGIN
 result:=crest_private.owner_external_match_workspace_pre_alias163(business,envelope,from_on,through_on);
 IF result->>'state'='absent' THEN RETURN result;END IF;
 canonical_revision:=(result->'snapshot'->'reference'->>'revisionId')::uuid;
 SELECT coalesce(max(sequence),0) INTO alias_sequence FROM crest.owner_external_alias_actions WHERE business_id=business;
 SELECT EXISTS(SELECT FROM crest.owner_external_alias_actions a WHERE a.business_id=business AND a.alias_envelope_id=envelope AND a.action_kind='link' AND NOT EXISTS(SELECT FROM crest.owner_external_alias_actions released WHERE(released.business_id,released.target_link_id)=(business,a.id))) INTO linked_away;
 FOR selected IN SELECT a.id FROM crest.owner_external_alias_actions a WHERE a.business_id=business AND a.canonical_envelope_id=envelope AND a.canonical_revision_id=canonical_revision AND a.action_kind='link'
  AND a.alias_revision_id=(SELECT r.id FROM crest.owner_external_evidence_revisions r WHERE r.business_id=business AND r.envelope_id=a.alias_envelope_id ORDER BY r.sequence DESC LIMIT 1)
  AND NOT EXISTS(SELECT FROM crest.owner_external_alias_actions released WHERE(released.business_id,released.target_link_id)=(business,a.id)) ORDER BY a.id LIMIT 1001
 LOOP
  IF cardinality(link_ids)>=1000 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='OWNER_EXTERNAL_ALIAS_SOURCE_LIMIT';END IF;
  PERFORM crest_private.owner_external_alias_action_receipt(business,selected.id);link_ids:=array_append(link_ids,selected.id);
 END LOOP;
 FOR state IN SELECT value FROM jsonb_array_elements(result->'componentStates') LOOP
  modes:=jsonb_build_object('receiptIdentityCompatible',state->'receiptIdentityCompatible','feeIdentityCompatible',state->'feeIdentityCompatible');
  IF linked_away THEN modes:=jsonb_build_object('receiptIdentityCompatible',false,'feeIdentityCompatible',false);
  ELSIF cardinality(link_ids)>0 THEN
   source:=crest_private.owner_external_match_component(business,state->>'kind',(state->>'id')::uuid);
   modes:=crest_private.owner_external_alias_identity_modes(business,envelope,canonical_revision,source,alias_sequence,link_ids,true);
  END IF;
  states:=states||jsonb_build_array(state||jsonb_build_object('receiptIdentityCompatible',modes->'receiptIdentityCompatible','feeIdentityCompatible',modes->'feeIdentityCompatible','directReceiptIdentityCompatible',state->'receiptIdentityCompatible','directFeeIdentityCompatible',state->'feeIdentityCompatible'));
 END LOOP;
 IF result->'activeMatch'->'body'?'aliasReview' THEN
  bound_ids:=ARRAY(SELECT jsonb_array_elements_text(result->'activeMatch'->'body'->'aliasReview'->'linkIds')::uuid);
  FOR part IN SELECT value FROM jsonb_array_elements(result->'activeMatch'->'body'->'slices') LOOP
   source:=crest_private.owner_external_match_component(business,part->>'componentKind',(part->>'componentId')::uuid);
   BEGIN
    modes:=crest_private.owner_external_alias_identity_modes(business,envelope,(result->'activeMatch'->>'revisionId')::uuid,source,alias_sequence,bound_ids,true);
   EXCEPTION WHEN SQLSTATE '40001' THEN
    IF SQLERRM<>'OWNER_EXTERNAL_ALIAS_IDENTITY_SOURCE_CHANGED' THEN RAISE;END IF;affected:=true;
   WHEN SQLSTATE '23514' THEN
    IF SQLERRM NOT IN('OWNER_EXTERNAL_ALIAS_IDENTITY_LINK_REQUIRED','OWNER_EXTERNAL_ALIAS_IDENTITY_ROOT_REQUIRED') THEN RAISE;END IF;affected:=true;
   END;
  END LOOP;
 END IF;
 result:=result||jsonb_build_object('schemaVersion',3,'componentStates',states,'aliasSourceLinked',linked_away,'aliasAffectedMatch',affected,
  'aliasReview',CASE WHEN cardinality(link_ids)>0 THEN jsonb_build_object('sequence',alias_sequence::text,'linkIds',to_jsonb(link_ids)) ELSE NULL END,
  'matchingState',CASE WHEN result->>'matchingState'='source_changed' THEN 'source_changed' WHEN affected THEN 'alias_changed' ELSE result->>'matchingState' END);
 IF octet_length(result::text)>6291456 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='OWNER_EXTERNAL_MATCH_SOURCE_LIMIT';END IF;
 RETURN result;
END $workspace$;
REVOKE ALL ON FUNCTION crest_private.owner_external_match_workspace_data(uuid,uuid,date,date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.owner_external_match_workspace_data(uuid,uuid,date,date) TO crest_finance_account_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;

-- END planning/proposals/owner_external_alias163_match_workspace.sql

-- BEGIN planning/proposals/owner_external_alias163_source.sql
-- Held163 complete alias source vocabulary20; no production/export admission.
RESET ROLE;
DO $baseline$ BEGIN
 IF (SELECT count(*) FROM supabase_migrations.schema_migrations)<>162 OR to_regclass('crest.owner_external_alias_actions') IS NULL
 OR (SELECT encode(sha256(convert_to(prosrc,'UTF8')),'hex') FROM pg_proc WHERE oid='crest_commands.business_source_page_v19(uuid,text,text,text[],integer)'::regprocedure) IS DISTINCT FROM '19e54a9123dfb6b9bdae32eb0146da69af928e0c0c8dd8fbb13762e01f7458f3'
 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_EXTERNAL_ALIAS_SOURCE_BASE_REQUIRED';END IF;
END $baseline$;
SET LOCAL ROLE crest_schema_owner;
GRANT SELECT(id,business_id,sequence,action_kind,alias_envelope_id,alias_revision_id,canonical_envelope_id,canonical_revision_id,target_link_id,body,operation_id,recovery_epoch,created_by,created_at) ON crest.owner_external_alias_actions TO crest_business_source_owner;
CREATE POLICY current_business_source_scope ON crest.owner_external_alias_actions FOR SELECT TO crest_business_source_owner USING(business_id=nullif(current_setting('crest.business_source_business',true),'')::uuid);
CREATE FUNCTION crest_private.business_source_dictionary_v20() RETURNS TABLE(source_name text,fields text[],business_column text)
LANGUAGE sql STABLE SET search_path=pg_catalog,pg_temp AS $dictionary$
 SELECT * FROM crest_private.business_source_dictionary_v19()
 UNION ALL SELECT 'crest.owner_external_alias_actions',ARRAY['id','business_id','sequence','action_kind','alias_envelope_id','alias_revision_id','canonical_envelope_id','canonical_revision_id','target_link_id','body','operation_id','recovery_epoch','created_by','created_at'],'business_id'
$dictionary$;
REVOKE ALL ON FUNCTION crest_private.business_source_dictionary_v20() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.business_source_dictionary_v20() TO crest_business_source_owner;
CREATE FUNCTION crest_commands.business_source_page_v20(requested_business uuid,requested_source text,expected_snapshot text,after_key text[],page_size integer)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER
SET search_path=pg_catalog,pg_temp SET row_security=on SET timezone='UTC' SET datestyle='ISO, YMD' SET bytea_output='hex' SET extra_float_digits=3 AS $source$
DECLARE d record; source_oid oid; pk text[]; projection text; key_sql text; keys jsonb; data jsonb; snapshot_value text; token text; next_cursor jsonb; types jsonb;
BEGIN
 IF current_setting('transaction_isolation')<>'repeatable read' OR current_setting('transaction_read_only')<>'on'
 THEN RAISE EXCEPTION USING ERRCODE='25001',MESSAGE='BUSINESS_SOURCE_SNAPSHOT_REQUIRED'; END IF;
 IF page_size IS NULL OR page_size<1 OR page_size>100 OR requested_business IS NULL
  OR (after_key IS NOT NULL AND (expected_snapshot IS NULL OR cardinality(after_key)<1 OR cardinality(after_key)>16 OR array_position(after_key,NULL) IS NOT NULL))
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='BUSINESS_SOURCE_REQUEST_REQUIRED'; END IF;
 SELECT * INTO d FROM crest_private.business_source_dictionary_v20() WHERE source_name=requested_source;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='BUSINESS_SOURCE_REQUEST_REQUIRED'; END IF;
 PERFORM crest_commands.business_configuration_export_context(requested_business);
 PERFORM set_config('crest.business_source_business',requested_business::text,true);
 snapshot_value:=pg_current_snapshot()::text;
 IF octet_length(snapshot_value)>16384 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='BUSINESS_SOURCE_LIMIT'; END IF;
 token:=encode(sha256(convert_to(jsonb_build_array('crest.business.rows/owner-external-alias-sources-v1',requested_business,pg_backend_pid(),transaction_timestamp(),snapshot_value)::text,'UTF8')),'hex');
 IF expected_snapshot IS NOT NULL AND expected_snapshot<>token THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='BUSINESS_SOURCE_SNAPSHOT_CHANGED'; END IF;
 source_oid:=to_regclass(d.source_name);
 IF d.source_name=ANY(ARRAY['crest.owner_funding_splits','crest.owner_external_alias_actions','crest.owner_external_match_actions','crest.owner_external_envelopes','crest.owner_external_evidence_revisions','crest.owner_actual_capital_returns','crest.owner_contribution_movements','crest.owner_funding_corrections','crest.owner_funding_correction_consumptions','crest.owner_contribution_lots','crest.owner_obligations','crest.financial_events','crest.owner_custody_range_movements','crest.owner_capital_return_reversals','crest.journal_lines']) AND (d.fields IS DISTINCT FROM(SELECT array_agg(a.attname::text ORDER BY a.attnum) FROM pg_attribute a WHERE a.attrelid=source_oid AND a.attnum>0 AND NOT a.attisdropped)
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
RESET ROLE;ALTER FUNCTION crest_commands.business_source_page_v20(uuid,text,text,text[],integer) OWNER TO crest_business_source_owner;
REVOKE ALL ON FUNCTION crest_commands.business_source_page_v20(uuid,text,text,text[],integer) FROM PUBLIC;

-- END planning/proposals/owner_external_alias163_source.sql

-- Normal role admission for the observed release candidate only.
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
GRANT SELECT ON crest.owner_external_alias_actions TO crest_backup_reader;
RESET ROLE;
GRANT EXECUTE ON FUNCTION crest_commands.record_fictional_owner_external_alias(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,jsonb) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.lookup_fictional_owner_external_alias_current(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,text) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.retire_fictional_owner_external_alias(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,text,text) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.read_fictional_owner_external_alias_workspace(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.read_fictional_owner_custody_interval_inventory(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,date,date) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.read_fictional_owner_custody_interval_boundary_inventory(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,date,date) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.read_fictional_owner_custody_interval_matching_inventory(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,date,date) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.read_fictional_owner_custody_interval_opening_inventory(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,date,date) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.read_fictional_owner_custody_interval_alias_inventory(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,date,date) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.business_source_page_v20(uuid,text,text,text[],integer) TO crest_export;

-- Exact-source versioned export handoff.
RESET ROLE;GRANT CREATE ON SCHEMA crest_commands TO crest_command_owner;SET LOCAL ROLE crest_command_owner;
CREATE FUNCTION crest_commands.record_posted_finance_export_access_v163(credential_hash bytea,expected_session uuid,expected_actor uuid,
 expected_issuer text,expected_subject uuid,expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,
 expected_epoch uuid,source_version integer,app_release text,observed_at text,manifest_digest text,archive_digest text,archive_bytes integer)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $handoff$
DECLARE operation uuid:=gen_random_uuid(); event uuid; scope jsonb; receipt jsonb; recorded timestamptz; observed timestamptz;
BEGIN
 IF expected_epoch IS NULL OR source_version IS NULL OR source_version<>163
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
 scope:=jsonb_build_object('profile','crest.posted-finance-source.v34','sourceSchemaVersion',source_version,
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
REVOKE ALL ON FUNCTION crest_commands.record_posted_finance_export_access_v163(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,integer,text,text,text,text,integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.record_posted_finance_export_access_v163(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,integer,text,text,text,text,integer) TO crest_web;
