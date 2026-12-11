-- HELD authoritative reference resolution. Invoke under the save command's
-- finance/session/recovery fences before granting application writers.
SET LOCAL ROLE crest_schema_owner;
GRANT SELECT(business_id,actor_id) ON crest.memberships TO crest_finance_integrity_owner;
CREATE POLICY opening_balance_details_member_integrity ON crest.memberships
 FOR SELECT TO crest_finance_integrity_owner USING(true);
GRANT EXECUTE ON FUNCTION crest_private.opening_worksheet_note(jsonb),
 crest_private.opening_worksheet_document(jsonb) TO crest_finance_integrity_owner;

CREATE FUNCTION crest_private.resolve_opening_balance_details(business uuid,worksheet uuid,evidence jsonb)
RETURNS void LANGUAGE plpgsql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on AS $resolve$
DECLARE parent crest.opening_worksheet_revisions; item jsonb; detail jsonb;
 account crest.accounts; version crest.account_versions; channel crest.money_channel_versions;
 profile crest.tax_profiles; expected_type text; expected_side text; expected_control text; reference text;
BEGIN
 PERFORM crest_private.validate_opening_balance_details(evidence);
 SELECT * INTO parent FROM crest.opening_worksheet_revisions w WHERE w.business_id=business AND w.id=worksheet;
 IF parent.id IS NULL OR parent.revision IS DISTINCT FROM (SELECT max(w.revision) FROM crest.opening_worksheet_revisions w WHERE w.business_id=business)
  OR evidence->>'cutoverOn' IS DISTINCT FROM to_char(parent.cutover_on,'YYYY-MM-DD')
  OR evidence->>'cutoverAt' IS DISTINCT FROM to_char(parent.cutover_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"') THEN
  RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OPENING_BALANCE_DETAILS_BOUNDARY_REQUIRED';
 END IF;
 FOR item IN SELECT value FROM jsonb_array_elements(evidence->'items') LOOP
  detail:=item->'detail';
  SELECT r.account_type,r.normal_side,r.control_kind INTO STRICT expected_type,expected_side,expected_control
   FROM (VALUES('wallet','asset','debit','wallet'),('cash','asset','debit','cash'),
    ('checks','asset','debit','checks'),('transfer_transit','asset','debit','transfer_transit'),
    ('owner_custody','asset','debit','owner_custody'),('tax_liability','liability','credit','tax_payable'),
    ('debt','liability','credit','debt'),('due_owner','liability','credit','due_owner'),
    ('equipment_cost','asset','debit','fixed_asset'),('accumulated_depreciation','asset','credit','accumulated_depreciation'),
    ('prepaid','asset','debit','prepaid'),('other_asset','asset','debit',NULL),('other_liability','liability','credit',NULL))
   r(kind,account_type,normal_side,control_kind) WHERE r.kind=item->>'kind';
  SELECT * INTO account FROM crest.accounts a WHERE a.business_id=business AND a.id=(item->>'accountId')::uuid;
  SELECT * INTO version FROM crest.account_versions v WHERE v.business_id=business AND v.account_id=account.id ORDER BY v.version DESC LIMIT 1;
  IF account.id IS NULL OR version.version::text IS DISTINCT FROM item->>'accountVersion' OR NOT version.active
   OR account.currency<>'USD' OR account.account_type<>expected_type OR account.normal_side<>expected_side
   OR account.control_kind IS DISTINCT FROM expected_control THEN
   RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OPENING_BALANCE_DETAILS_ACCOUNT_REQUIRED';
  END IF;
  IF item->>'kind' IN('wallet','owner_custody') THEN
   SELECT * INTO channel FROM crest.money_channel_versions c WHERE c.business_id=business
    AND c.channel_id=(detail->>'channelId')::uuid AND c.effective_from<=parent.cutover_on
    ORDER BY c.effective_from DESC LIMIT 1;
   IF channel.id IS NULL OR NOT channel.active OR channel.version::text IS DISTINCT FROM detail->>'channelVersion'
    OR channel.account_id<>account.id OR NOT crest_private.money_channel_account_matches(channel.kind,channel.ownership_scope,account)
    OR (item->>'kind'='wallet' AND (channel.kind<>'wallet' OR channel.ownership_scope<>'dedicated_business'))
    OR (item->>'kind'='owner_custody' AND (channel.ownership_scope<>'mixed_personal' OR channel.owner_actor_id::text IS DISTINCT FROM detail->>'ownerId')) THEN
    RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OPENING_BALANCE_DETAILS_CHANNEL_REQUIRED';
   END IF;
  END IF;
  -- A retained owner's obligation/custody does not disappear when login access
  -- is revoked. Membership proves business identity, not current permission.
  IF item->>'kind' IN('owner_custody','due_owner') AND NOT EXISTS(SELECT FROM crest.memberships m
   WHERE m.business_id=business AND m.actor_id=(detail->>'ownerId')::uuid) THEN
   RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OPENING_BALANCE_DETAILS_OWNER_REQUIRED';
  END IF;
  IF item->>'kind'='tax_liability' AND detail->'profileId'<>'null' THEN
   SELECT * INTO profile FROM crest.tax_profiles p WHERE p.business_id=business AND p.id=(detail->>'profileId')::uuid;
   IF profile.id IS NULL OR profile.version::text IS DISTINCT FROM detail->>'profileVersion'
    OR profile.jurisdiction IS DISTINCT FROM detail->>'jurisdiction' OR profile.effective_from>parent.cutover_on
    OR profile.id IS DISTINCT FROM (SELECT p.id FROM crest.tax_profiles p WHERE p.business_id=business
     AND p.jurisdiction=profile.jurisdiction AND p.scope_key=profile.scope_key AND p.effective_from<=parent.cutover_on
     ORDER BY p.effective_from DESC LIMIT 1) THEN
    RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OPENING_BALANCE_DETAILS_TAX_PROFILE_REQUIRED';
   END IF;
  END IF;
  IF item->>'kind'='transfer_transit' THEN
   FOREACH reference IN ARRAY ARRAY['originAccountId','destinationAccountId'] LOOP
    IF NOT EXISTS(SELECT FROM crest.accounts a JOIN LATERAL(SELECT v.active FROM crest.account_versions v
      WHERE v.business_id=a.business_id AND v.account_id=a.id ORDER BY v.version DESC LIMIT 1) v ON v.active
     WHERE a.business_id=business AND a.id=(detail->>reference)::uuid AND a.currency='USD') THEN
     RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OPENING_BALANCE_DETAILS_TRANSFER_ACCOUNT_REQUIRED';
    END IF;
   END LOOP;
  END IF;
 END LOOP;
END $resolve$;

CREATE FUNCTION crest_private.check_opening_balance_details_context()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $context$
BEGIN PERFORM crest_private.resolve_opening_balance_details(NEW.business_id,NEW.worksheet_revision_id,NEW.evidence); RETURN NEW; END $context$;
CREATE TRIGGER opening_balance_details_context BEFORE INSERT ON crest.opening_balance_details_schedule_revisions
 FOR EACH ROW EXECUTE FUNCTION crest_private.check_opening_balance_details_context();
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
ALTER FUNCTION crest_private.check_opening_balance_details_context() OWNER TO crest_finance_integrity_owner;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
REVOKE ALL ON FUNCTION crest_private.resolve_opening_balance_details(uuid,uuid,jsonb),
 crest_private.check_opening_balance_details_context() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.resolve_opening_balance_details(uuid,uuid,jsonb)
 TO crest_finance_integrity_owner;
