-- Held P33 prefix proof: include approved zero-net receipt envelopes.
-- Existing accepted source bytes are preserved; only identity aggregation changes.
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.unclassified_prior_economic_identities(business uuid,before_sequence bigint)
RETURNS jsonb LANGUAGE plpgsql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on AS $identities$
DECLARE result jsonb;
BEGIN
 IF business IS NULL OR before_sequence IS NULL OR before_sequence<1 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='UNCLASSIFIED_OUTFLOW_IDENTITY_PREFIX_REQUIRED';END IF;
 WITH eligible AS(
  SELECT mm.evidence_id AS id FROM crest.money_movements mm JOIN crest.financial_events e ON(e.business_id,e.id)=(mm.business_id,mm.event_id) JOIN crest.atomic_finance_groups g ON(g.business_id,g.id)=(e.business_id,e.group_id)
  WHERE mm.business_id=business AND mm.evidence_id IS NOT NULL AND g.commit_sequence<before_sequence
  UNION
  SELECT z.id FROM crest.external_money_evidence z JOIN crest.receipt_embedded_fees f ON(f.business_id,f.payment_id,f.zero_net_evidence_id)=(z.business_id,z.zero_net_receipt_payment_id,z.id)
  JOIN crest.financial_events e ON(e.business_id,e.payment_id)=(f.business_id,f.payment_id) JOIN crest.atomic_finance_groups g ON(g.business_id,g.id)=(e.business_id,e.group_id)
  WHERE z.business_id=business AND z.signed_cents=0 AND f.net_cents=0 AND g.commit_sequence<before_sequence
 ),bounded AS(SELECT id FROM eligible LIMIT 10001)
 SELECT coalesce(jsonb_agg(jsonb_build_object('businessId',x.business_id,'providerNamespace',x.provider_namespace,'accountId',x.external_account_id,'envelopeId',x.id,'identity',jsonb_build_object('namespace',x.id_namespace,'id',x.external_id)) ORDER BY x.id),'[]'::jsonb) INTO result FROM crest.external_money_evidence x JOIN bounded b ON b.id=x.id WHERE x.business_id=business;
 IF jsonb_array_length(result)>10000 OR octet_length(result::text)>16777216 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='UNCLASSIFIED_OUTFLOW_IDENTITY_PREFIX_CAPACITY_REQUIRED';END IF;
 RETURN result;
END $identities$;
REVOKE ALL ON FUNCTION crest_private.unclassified_prior_economic_identities(uuid,bigint) FROM PUBLIC;
-- The exact prefix expression and accepted source bodies are pinned below.
DO $patch$ DECLARE signature text;expected text;definition text;changed text;needle text:=$needle$SELECT coalesce(jsonb_agg(jsonb_build_object('businessId',prior_evidence.business_id,'providerNamespace',prior_evidence.provider_namespace,'accountId',prior_evidence.external_account_id,'envelopeId',prior_evidence.id,'identity',jsonb_build_object('namespace',prior_evidence.id_namespace,'id',prior_evidence.external_id)) ORDER BY prior_evidence.id),'[]'::jsonb) INTO identities FROM crest.external_money_evidence prior_evidence WHERE prior_evidence.business_id=business AND EXISTS(SELECT FROM crest.money_movements mm JOIN crest.financial_events pe ON(pe.business_id,pe.id)=(mm.business_id,mm.event_id) JOIN crest.atomic_finance_groups pg ON(pg.business_id,pg.id)=(pe.business_id,pe.group_id) WHERE(mm.business_id,mm.evidence_id)=(prior_evidence.business_id,prior_evidence.id) AND pg.commit_sequence<g.commit_sequence);$needle$;BEGIN
 FOR signature,expected IN VALUES ('crest_private.verify_unclassified_outflow(uuid,uuid)','50f5c7a3d837316acfb04c2cbcd3a4748a0a41ca8f4c64de0fbce53275e5f50b'),('crest_private.verify_unclassified_outflow_history(uuid,uuid)','096a352e62285aa8f9c976f53054ee496d9c4622bac88cff5adc3220fe6d7791') LOOP
  IF NOT EXISTS(SELECT FROM pg_proc WHERE oid=signature::regprocedure AND proowner='crest_finance_integrity_owner'::regrole AND NOT prosecdef AND encode(sha256(convert_to(prosrc,'UTF8')),'hex')=expected) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='UNCLASSIFIED_OUTFLOW_IDENTITY_PROOF_BASE_REQUIRED';END IF;
  SELECT pg_get_functiondef(signature::regprocedure) INTO definition;IF (length(definition)-length(replace(definition,needle,'')))<>length(needle) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='UNCLASSIFIED_OUTFLOW_IDENTITY_PROOF_BASE_REQUIRED';END IF;
  changed:=replace(definition,needle,'identities:=crest_private.unclassified_prior_economic_identities(business,g.commit_sequence);');EXECUTE changed;
 END LOOP;
END $patch$;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
