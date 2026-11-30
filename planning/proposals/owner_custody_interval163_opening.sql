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
