-- HELD immutable opening source inspector for the ledger. No mutable draft read.
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.read_fictional_opening_ledger_source(
 credential_hash bytea,expected_session uuid,expected_actor uuid,expected_issuer text,expected_subject uuid,
 expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,
 requested_component uuid,expected_source_sha256 text
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $source$
DECLARE component crest.opening_posted_components; cutover crest.opening_cutovers; original jsonb; documents jsonb; result jsonb;
BEGIN
 IF requested_component IS NULL OR expected_source_sha256 IS NULL OR expected_source_sha256!~'^[a-f0-9]{64}$'
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OPENING_REPORT_SOURCE_REQUIRED'; END IF;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 PERFORM set_config('crest.business_id',requested_business::text,true);
 SELECT * INTO component FROM crest.opening_posted_components WHERE business_id=requested_business AND id=requested_component;
 IF NOT FOUND OR component.basis->>'sourceSha256' IS DISTINCT FROM expected_source_sha256 THEN RETURN jsonb_build_object('state','absent'); END IF;
 SELECT * INTO STRICT cutover FROM crest.opening_cutovers WHERE business_id=requested_business AND id=component.cutover_id;
 PERFORM crest_private.verify_opening_report_sources(requested_business,cutover.cutover_on);
 original:=component.basis->'source';
 SELECT coalesce(jsonb_agg(document ORDER BY document->>'reference',document->>'sha256'),'[]'::jsonb) INTO documents
 FROM(SELECT DISTINCT document FROM(VALUES(original->'evidence'),(original->'chargeEvidence'),(original->'billEvidence'),
  (original->'receiptEvidence'),(original->'root'->'receiptEvidence'),(original->'item'->'obligationEvidence'),(original->'item'->'refundEvidence')) evidence(document)
  WHERE crest_private.opening_worksheet_document(document)) retained;
 result:=jsonb_build_object('state','ready','schemaVersion',1,'businessId',requested_business,'componentId',component.id,
  'cutoverId',cutover.id,'openedOn',to_char(cutover.cutover_on,'YYYY-MM-DD'),'kind',component.source_kind,
  'sourceId',component.source_id,'sourceItemId',component.source_item_id,'sourceVersion',component.basis->>'sourceVersion',
  'sourceSha256',expected_source_sha256,'accountId',component.account_id,'debitCents',component.debit_cents::text,'creditCents',component.credit_cents::text,
  'reference',coalesce(nullif(original->>'legacyReference',''),nullif(original->>'externalId',''),nullif(original->'root'->>'externalId',''),
   nullif(original->'evidence'->>'reference',''),CASE WHEN component.source_kind='opening_equity' THEN 'Opening equity' ELSE 'Retained opening record' END),
  'description',coalesce(nullif(original->>'scope',''),nullif(original->>'purpose',''),nullif(original->>'equityBasis','')),
  'documents',documents);
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 RETURN result;
END $source$;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_opening_ledger_source(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.read_fictional_opening_ledger_source(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,text) TO crest_finance_preview;
