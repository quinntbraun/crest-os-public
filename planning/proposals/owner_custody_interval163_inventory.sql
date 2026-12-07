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
