-- Exact held176 source-review wrapper; underlying readers remain closed.
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
RESET ROLE;
SET LOCAL ROLE crest_finance_account_owner;
CREATE OR REPLACE FUNCTION crest_commands.read_unclassified_resolution_source176(
 cookie_hash bytea, session_key uuid, actor_key uuid, provider_issuer text,
 provider_subject uuid, provider_session uuid, provider_expiry timestamptz,
 requested_business uuid, expected_epoch uuid, source_kind text, target_id uuid
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER
SET search_path=pg_catalog,pg_temp SET row_security=on AS $function$
DECLARE selected_operation uuid; selected_item uuid; selected_cause text; selected_body jsonb; selected_family text; original_epoch uuid; original jsonb; outcome jsonb;
BEGIN
 PERFORM crest_commands.read_unclassified_report_history176();
 IF source_kind='payable' THEN
  RETURN crest_commands.read_fictional_supplier_payable_capacity(cookie_hash,session_key,actor_key,provider_issuer,provider_subject,provider_session,provider_expiry,requested_business,expected_epoch,target_id);
 ELSIF source_kind='classification' THEN
  PERFORM crest_commands.read_authorized_business_context(cookie_hash,session_key,actor_key,provider_issuer,provider_subject,provider_session,provider_expiry,requested_business);
  PERFORM set_config('crest.business_id',requested_business::text,true),set_config('crest.actor_id',actor_key::text,true);
  SELECT r.operation_id,r.item_id,r.cause INTO selected_operation,selected_item,selected_cause FROM crest.unclassified_outflow_resolutions r WHERE r.business_id=requested_business AND r.id=target_id AND r.action='classify';
  IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='UNCLASSIFIED_CLASSIFICATION_SOURCE_REQUIRED';END IF;
  PERFORM set_config('crest.operation_id',selected_operation::text,true);
  SELECT o.result->'body' INTO selected_body FROM crest_private.operations o WHERE o.business_id=requested_business AND o.operation_id=selected_operation AND o.actor_id=actor_key AND o.state='committed';
  selected_family:=CASE selected_cause WHEN 'owner_distribution' THEN 'distribution' WHEN 'ordinary_expense' THEN 'expense' WHEN 'fixed_asset' THEN 'capital' WHEN 'prepaid' THEN 'capital' WHEN 'bank_error_return' THEN 'bank_return' WHEN 'payable_settlement' THEN 'payable' WHEN 'transfer_dispatch' THEN 'transfer' ELSE NULL END;
  IF selected_family IS NULL OR selected_body IS NULL OR selected_body->>'itemId' IS DISTINCT FROM selected_item::text OR selected_body->'reference'->>'resolutionId' IS DISTINCT FROM target_id::text THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_CLASSIFICATION_SOURCE_REQUIRED';END IF;
  original_epoch:=(selected_body->'reference'->>'recoveryEpoch')::uuid;
  original:=jsonb_build_object('schemaVersion',1,'businessId',requested_business,'commandType','finance.unclassified_outflow.'||selected_family,'reference',jsonb_build_object('operationId',selected_operation,'recoveryEpoch',original_epoch,'itemId',selected_item,'resolutionId',target_id));
  outcome:=crest_commands.lookup_unclassified_resolution_reference(cookie_hash,session_key,actor_key,provider_issuer,provider_subject,provider_session,provider_expiry,requested_business,expected_epoch,selected_family,selected_operation,original_epoch,selected_item,target_id);
  IF outcome->>'state' IS DISTINCT FROM 'committed' THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_CLASSIFICATION_SOURCE_REQUIRED';END IF;
  RETURN jsonb_build_object('schemaVersion',1,'businessId',requested_business,'recoveryEpoch',expected_epoch,'family','classification','original',original,'classificationFamily',selected_family,'outcome',outcome);
 ELSIF source_kind='capital_recognition' THEN
  RETURN crest_commands.read_fictional_capital_recognition_history(cookie_hash,session_key,actor_key,provider_issuer,provider_subject,provider_session,provider_expiry,requested_business,expected_epoch,target_id);
 END IF;
 RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='UNCLASSIFIED_RESOLUTION_SOURCE_REQUIRED';
END $function$;
REVOKE ALL ON FUNCTION crest_commands.read_unclassified_resolution_source176(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,text,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.read_unclassified_resolution_source176(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,text,uuid) TO crest_finance_preview;
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
RESET ROLE;
