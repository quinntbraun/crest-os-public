-- The general bank/wallet predicate remains closed to physical channels.
-- Only commands with an explicit custody branch use this helper.
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
CREATE FUNCTION crest_private.physical_channel182(tenant uuid,channel uuid,as_of date,zone text,history boolean DEFAULT false)
RETURNS uuid LANGUAGE sql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on AS $sql$
 SELECT v.id
 FROM (
   SELECT c.* FROM crest.money_channel_versions c
   WHERE (c.business_id,c.channel_id)=(tenant,channel) AND c.effective_from<=as_of
   ORDER BY c.effective_from DESC,c.version DESC LIMIT 1
 ) v
 JOIN crest.accounts a ON (a.business_id,a.id)=(v.business_id,v.account_id)
 WHERE v.active AND v.kind IN ('cash','checks') AND v.provider_namespace IS NULL
   AND crest_private.money_channel_account_matches(v.kind,v.ownership_scope,a)
   AND (history OR (
     ((v.opening_state='verified_zero' AND v.opening_on<=as_of)
       OR crest_private.opening_channel_approved(v,as_of,zone))
     AND (SELECT av.active FROM crest.account_versions av WHERE (av.business_id,av.account_id)=(tenant,v.account_id)
       ORDER BY av.version DESC LIMIT 1)
     AND (SELECT latest.active FROM crest.money_channel_versions latest
       WHERE (latest.business_id,latest.channel_id)=(tenant,channel)
         AND latest.effective_from<=(statement_timestamp() AT TIME ZONE zone)::date
       ORDER BY latest.effective_from DESC,latest.version DESC LIMIT 1)
   ));
$sql$;
CREATE FUNCTION crest_private.receipt_channel182(tenant uuid,channel uuid,as_of date,zone text)
RETURNS uuid LANGUAGE sql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on AS $sql$
 SELECT coalesce(crest_private.direct_receipt_channel(tenant,channel,as_of,zone),
                 crest_private.physical_channel182(tenant,channel,as_of,zone));
$sql$;
CREATE FUNCTION crest_private.spending_channel182(tenant uuid,channel uuid,as_of date,zone text)
RETURNS uuid LANGUAGE sql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on AS $sql$
 SELECT coalesce(crest_private.direct_receipt_channel(tenant,channel,as_of,zone),
   (SELECT c.id FROM crest.money_channel_versions c WHERE c.business_id=tenant AND c.kind='cash'
     AND c.id=crest_private.physical_channel182(tenant,channel,as_of,zone)));
$sql$;
CREATE FUNCTION crest_private.money_namespace182(v crest.money_channel_versions)
RETURNS text LANGUAGE sql IMMUTABLE SET search_path=pg_catalog,pg_temp AS $sql$
 SELECT CASE v.kind WHEN 'cash' THEN 'physical_cash' WHEN 'checks' THEN 'physical_checks' ELSE v.provider_namespace END;
$sql$;

-- A local paper-check identifier links custody, never a bank account number.
-- Reject typo fields, ambiguity from repeated JSON keys and malformed dates.
CREATE FUNCTION crest_private.check_document182(raw text) RETURNS jsonb
 LANGUAGE plpgsql IMMUTABLE SET search_path=pg_catalog,pg_temp SET datestyle='ISO,YMD' AS $sql$
DECLARE doc jsonb; key text;
BEGIN
 IF raw IS NULL OR char_length(raw)>1000 OR NOT (raw IS JSON OBJECT WITH UNIQUE KEYS)
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CHECK_DOCUMENT_REQUIRED'; END IF;
 doc:=raw::jsonb;
 IF doc-ARRAY['payer','bank','number','datedOn','reference']<>'{}'::jsonb
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CHECK_DOCUMENT_REQUIRED'; END IF;
 FOREACH key IN ARRAY ARRAY['payer','bank','number','datedOn','reference'] LOOP
   IF jsonb_typeof(doc->key) IS DISTINCT FROM 'string'
     OR char_length(doc->>key) NOT BETWEEN 1 AND (CASE WHEN key='number' THEN 40 ELSE 180 END)
     OR doc->>key<>btrim(doc->>key) OR doc->>key ~ '[[:cntrl:]]'
   THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CHECK_DOCUMENT_REQUIRED'; END IF;
 END LOOP;
 IF doc->>'datedOn' !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
   OR (doc->>'datedOn')::date<DATE '1900-01-01'
   OR to_char((doc->>'datedOn')::date,'YYYY-MM-DD')<>doc->>'datedOn'
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CHECK_DOCUMENT_REQUIRED'; END IF;
 RETURN doc;
EXCEPTION WHEN data_exception THEN
 RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CHECK_DOCUMENT_REQUIRED';
END $sql$;

CREATE FUNCTION crest_private.validate_instrument182(tenant uuid,payment uuid,identity jsonb,
  channel_kind text,received date,reason text,prior_to bigint DEFAULT NULL)
RETURNS void LANGUAGE plpgsql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on AS $sql$
DECLARE doc jsonb;
BEGIN
 IF channel_kind='cash' AND identity IS NOT NULL THEN
   RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CASH_PROVIDER_NOT_ALLOWED';
 END IF;
 IF channel_kind<>'checks' THEN RETURN;END IF;
 IF (identity->>'namespace',identity->>'id') IS DISTINCT FROM ('held_check_v1'::text,payment::text)
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CHECK_DOCUMENT_REQUIRED'; END IF;
 doc:=crest_private.check_document182(identity->>'rawReference');
 IF (doc->>'datedOn')::date>received
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CHECK_POSTDATED_REVIEW_REQUIRED'; END IF;
 IF reason IS NULL AND EXISTS (
   SELECT FROM crest.payments p
   JOIN crest.money_channel_versions c ON (c.business_id,c.id)=(tenant,p.channel_version_id)
   JOIN crest.financial_events e ON (e.business_id,e.payment_id)=(tenant,p.id) AND e.template='P03'
   JOIN crest.atomic_finance_groups g ON (g.business_id,g.id)=(tenant,e.group_id)
   JOIN crest.money_movements m ON (m.business_id,m.event_id)=(tenant,e.id)
   JOIN crest.external_money_evidence x ON (x.business_id,x.id)=(tenant,m.evidence_id)
   WHERE p.business_id=tenant AND c.kind='checks' AND p.id<>payment
     AND (prior_to IS NULL OR g.commit_sequence<prior_to)
     AND CASE WHEN x.provider_namespace='physical_checks'
       AND x.id_namespace='held_check_v1' AND x.external_id=p.id::text THEN
       (lower(x.raw_reference::jsonb->>'payer'),lower(x.raw_reference::jsonb->>'bank'),lower(x.raw_reference::jsonb->>'number'))
       =(lower(doc->>'payer'),lower(doc->>'bank'),lower(doc->>'number')) ELSE false END
 ) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='DIRECT_RECEIPT_DUPLICATE_REVIEW_REQUIRED'; END IF;
END $sql$;
REVOKE ALL ON FUNCTION crest_private.physical_channel182(uuid,uuid,date,text,boolean),
 crest_private.receipt_channel182(uuid,uuid,date,text),
 crest_private.spending_channel182(uuid,uuid,date,text),
 crest_private.money_namespace182(crest.money_channel_versions),
 crest_private.check_document182(text),
 crest_private.validate_instrument182(uuid,uuid,jsonb,text,date,text,bigint) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.physical_channel182(uuid,uuid,date,text,boolean),
 crest_private.receipt_channel182(uuid,uuid,date,text),
 crest_private.spending_channel182(uuid,uuid,date,text),
 crest_private.money_namespace182(crest.money_channel_versions),
 crest_private.check_document182(text),
 crest_private.validate_instrument182(uuid,uuid,jsonb,text,date,text,bigint)
 TO crest_finance_account_owner,crest_finance_integrity_owner;
RESET ROLE;
