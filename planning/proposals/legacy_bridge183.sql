-- A component is one contiguous, evidenced portion of the receipt. A
-- partially consumed line can appear multiple times with disjoint offsets.
SET LOCAL ROLE crest_schema_owner;
CREATE FUNCTION crest_private.legacy_bridge183(tenant uuid,input jsonb,c crest.opening_cutovers,observed timestamptz)
RETURNS jsonb LANGUAGE plpgsql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on SET DateStyle='ISO,YMD' AS $sql$
DECLARE
 d jsonb:=input->'detail';customer uuid:=(d->>'customerId')::uuid; received date:=(input->>'effectiveOn')::date;
 p jsonb;total numeric:=0; available numeric:=0; width numeric; schedule jsonb:='[]';
BEGIN
 IF (d->>'cutoverId')::uuid<>c.id OR received>=c.cutover_on
   OR NOT EXISTS(SELECT FROM crest.customers r WHERE (r.business_id,r.id)=(tenant,customer))
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='LEGACY_CUTOVER_REQUIRED'; END IF;
 IF EXISTS(SELECT FROM crest.opening_funds_origins r WHERE r.business_id=tenant
       AND lower(r.external_id)=lower(d->>'receipt') AND lower(r.source_namespace)=lower(d->>'source'))
    OR EXISTS(SELECT FROM crest.external_money_evidence r WHERE r.business_id=tenant
       AND lower(r.external_id)=lower(d->>'receipt')
       AND lower(d->>'source') IN (lower(r.id_namespace),lower(r.provider_namespace)))
    OR EXISTS(SELECT FROM crest.legacy_settlements r WHERE r.business_id=tenant AND r.created_at<observed AND r.kind='register'
       AND lower(r.request#>>'{input,detail,receipt}')=lower(d->>'receipt')
       AND lower(r.request#>>'{input,detail,source}')=lower(d->>'source'))
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='LEGACY_RECEIPT_OVERLAP'; END IF;
 FOR p IN SELECT value FROM jsonb_array_elements(d->'parts') LOOP
  IF NOT crest_private.legacy_part183(p,received,c.cutover_on) THEN
    RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='LEGACY_PART_REQUIRED';
  END IF;
  -- The opening ledger has no sub-line offsets. Matching charge references
  -- cannot prove distinct ownership and therefore require reconciliation.
  IF EXISTS(SELECT FROM crest.opening_receivable_origins r WHERE r.business_id=tenant AND r.cutover_id=c.id
     AND ((r.customer_id=customer AND lower(r.legacy_reference)=lower(p->>'invoice'))
        OR r.charge_evidence_sha256=input#>>'{evidence,sha256}')) THEN
    RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='LEGACY_OPENING_OVERLAP';
  END IF;
  width:=(p->>'lastCent')::numeric-(p->>'firstCent')::numeric+1;
  schedule:=schedule||jsonb_build_array(jsonb_build_object('firstCent',(total+1)::text,'lastCent',(total+width)::text));
  total:=total+width;
  IF p->>'status'='settled' THEN available:=available+width; END IF;
 END LOOP;
 IF total<>(input->>'cents')::numeric OR available=0 THEN
  RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='LEGACY_TOTAL_REQUIRED';
 END IF;
 -- A charge line can be split across receipts. All original component
 -- attributes must agree, and the same original cents cannot be used twice.
 IF EXISTS(
  WITH parts AS MATERIALIZED(
    SELECT x.p,x.idx FROM jsonb_array_elements(d->'parts') WITH ORDINALITY x(p,idx)
  ), earlier AS (
    SELECT x.p AS part,x.idx,customer AS payer FROM parts x
    UNION ALL SELECT x.p,0,r.customer_id FROM crest.legacy_settlements r
     CROSS JOIN LATERAL jsonb_array_elements(r.request#>'{input,detail,parts}') x(p)
     WHERE r.business_id=tenant AND r.kind='register' AND r.created_at<observed
       AND lower(r.request#>>'{input,detail,source}')=lower(d->>'source')
  )
  SELECT FROM parts x JOIN earlier y ON x.idx>y.idx
    AND lower(x.p->>'invoice')=lower(y.part->>'invoice') AND lower(x.p->>'line')=lower(y.part->>'line')
  WHERE y.payer<>customer OR
    x.p-ARRAY['firstCent','lastCent','status','history','closedOn']<>y.part-ARRAY['firstCent','lastCent','status','history','closedOn']
    OR numrange((x.p->>'firstCent')::numeric,(x.p->>'lastCent')::numeric,'[]') &&
       numrange((y.part->>'firstCent')::numeric,(y.part->>'lastCent')::numeric,'[]')
 ) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='LEGACY_CHARGE_OVERLAP'; END IF;
 RETURN jsonb_build_object('customerId',customer,'part',NULL,'rootId',NULL,'targetId',NULL,
   'caseReference',input->'caseReference','firstCent','1','lastCent',total::text,'availableCents',available::text,
   'schedule',schedule,'lines','[]'::jsonb,'template',NULL,'money',NULL);
END $sql$;REVOKE ALL ON FUNCTION crest_private.legacy_bridge183(uuid,jsonb,crest.opening_cutovers,timestamptz) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.legacy_bridge183(uuid,jsonb,crest.opening_cutovers,timestamptz) TO crest_finance_account_owner,crest_finance_integrity_owner;
RESET ROLE;
