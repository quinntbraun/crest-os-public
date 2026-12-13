-- An inclusive amount and a net discount are kept separately. The selected
-- offsets are on the original historical line, never the current tax rate.
SET LOCAL ROLE crest_schema_owner;
CREATE FUNCTION crest_private.legacy_part183(p jsonb, received date, boundary date)
RETURNS boolean LANGUAGE plpgsql IMMUTABLE SET search_path=pg_catalog,pg_temp SET DateStyle='ISO,YMD' AS $sql$
DECLARE
 names constant text[]:=ARRAY['invoice','line','kind','description','chargedOn','dueOn','netCents','taxCents',
  'discountCents','taxBasis','jurisdiction','firstCent','lastCent','status','closedOn','history'];
 net numeric; tax numeric; discount numeric; first_cent numeric;last_cent numeric;
BEGIN
 IF (jsonb_typeof(p)='object' AND p?&names AND p-names='{}'::jsonb
    AND crest_private.business_transfer_text(p->'invoice',200) AND crest_private.business_transfer_text(p->'line',120)
    AND p->>'kind' IN ('service','tip') AND crest_private.business_transfer_text(p->'description',500)
    AND crest_private.book_date181(p->'chargedOn') AND (p->>'chargedOn')::date<boundary
    AND ((p->'dueOn'='null'::jsonb) OR (p->>'kind'='service' AND crest_private.book_date181(p->'dueOn')))
    AND crest_private.book_amount181(p->'netCents') AND crest_private.book_amount181(p->'taxCents')
    AND crest_private.book_amount181(p->'discountCents') AND crest_private.book_amount181(p->'firstCent')
    AND crest_private.book_amount181(p->'lastCent')
    AND p->>'taxBasis' IN ('nontaxable','exempt','inclusive')
    AND crest_private.business_transfer_text(p->'jurisdiction',120)
    AND p->>'status' IN ('settled','credited','refunded','failed')
    AND CASE WHEN p->>'status'='settled' THEN p->'closedOn'='null' AND p->'history'='null'
      ELSE crest_private.book_date181(p->'closedOn') AND (p->>'closedOn')::date>=received
        AND (p->>'closedOn')::date<boundary AND crest_private.business_transfer_text(p->'history',500) END) IS NOT TRUE
 THEN RETURN false; END IF;
 net:=(p->>'netCents')::numeric;tax:=(p->>'taxCents')::numeric;discount:=(p->>'discountCents')::numeric;
 first_cent:=(p->>'firstCent')::numeric;last_cent:=(p->>'lastCent')::numeric;
 RETURN (net>0 AND net+tax<=9223372036854775807 AND net+discount<=9223372036854775807
   AND (discount=0 OR p->>'kind'='service') AND (tax=0 OR p->>'taxBasis'='inclusive')
   AND first_cent BETWEEN 1 AND last_cent AND last_cent<=net+tax) IS TRUE;
END $sql$;

CREATE FUNCTION crest_private.legacy_valid183(input jsonb)
RETURNS boolean LANGUAGE plpgsql IMMUTABLE SET search_path=pg_catalog,pg_temp AS $sql$
DECLARE
 keys constant text[]:=ARRAY['kind','cents','effectiveOn','detail','caseReference','evidence','approval','reason','money','feeCents','feeIdentity','confirmed'];
 k text:=input->>'kind';d jsonb:=input->'detail';fee jsonb:=input->'feeIdentity';names text[];
BEGIN
 IF (jsonb_typeof(input)='object' AND octet_length(input::text)<=60000 AND input?&keys AND input-keys='{}'
   AND k IN ('register','service_credit','charge_failure','tip_return','tip_failure','tip_to_funds','payout','fund_failure','payout_failed','charge_recovery','fund_recovery','tip_recovery','credit_reversal','tip_restoration') AND jsonb_typeof(d)='object'
   AND crest_private.book_date181(input->'effectiveOn') AND crest_private.book_amount181(input->'cents') AND input->>'cents'<>'0'
   AND crest_private.business_transfer_text(input->'caseReference',200) AND crest_private.unclassified_document(input->'evidence')
   AND crest_private.unclassified_document(input->'approval') AND crest_private.business_transfer_text(input->'reason',1000)
   AND input->'confirmed'='true' AND crest_private.book_amount181(input->'feeCents')
   AND CASE WHEN k IN ('register','service_credit','tip_to_funds','credit_reversal','tip_restoration') THEN input->'money'='null'
    ELSE crest_private.book_money_valid181(input->'money') END
   AND ((input->>'feeCents'='0' AND fee='null'::jsonb) OR (input->>'feeCents'<>'0'
     AND jsonb_typeof(fee)='object' AND fee?&ARRAY['namespace','id','evidence'] AND fee-ARRAY['namespace','id','evidence']='{}'
     AND jsonb_typeof(fee->'namespace')='string' AND fee->>'namespace'~'^[A-Za-z0-9][A-Za-z0-9_.-]{0,79}$'
     AND crest_private.business_transfer_text(fee->'id',200) AND crest_private.unclassified_document(fee->'evidence')
     AND k IN ('payout_failed','charge_recovery','fund_recovery','tip_recovery')
     AND (input->>'feeCents')::numeric<(input->>'cents')::numeric))) IS NOT TRUE THEN RETURN false; END IF;
 IF k='register' THEN
  names:=ARRAY['cutoverId','customerId','source','receipt','parts','bridgeVerified'];
  RETURN (d?&names AND d-names='{}' AND crest_private.unclassified_uuid(d->'cutoverId')
    AND crest_private.unclassified_uuid(d->'customerId') AND d->'bridgeVerified'='true'
    AND crest_private.business_transfer_text(d->'source',120) AND crest_private.business_transfer_text(d->'receipt',200)
    AND jsonb_typeof(d->'parts')='array' AND jsonb_array_length(d->'parts') BETWEEN 1 AND 200) IS TRUE;
 END IF;
 names:=ARRAY['rootId','part','targetId','enforceable','originalTaxVerified'];
 RETURN (d?&names AND d-names='{}' AND crest_private.unclassified_uuid(d->'rootId')
   AND jsonb_typeof(d->'part')='string' AND d->>'part'~'^[1-9][0-9]{0,2}$' AND (d->>'part')::int<=200
   AND d->'originalTaxVerified'='true'
   AND d->'enforceable'=to_jsonb(k='charge_failure')
   AND CASE WHEN k IN ('service_credit','charge_failure','tip_return','tip_failure','tip_to_funds')
    THEN d->'targetId'='null' ELSE crest_private.unclassified_uuid(d->'targetId') END) IS TRUE;
END $sql$;

CREATE FUNCTION crest_private.legacy_receipt183(d crest.legacy_settlements)
RETURNS jsonb LANGUAGE sql STABLE SET search_path=pg_catalog,pg_temp SET TimeZone='UTC' SET DateStyle='ISO,YMD' AS $sql$
 SELECT jsonb_build_object('schemaVersion',1,'businessId',d.business_id,'id',d.id,
  'state',CASE WHEN d.kind='register' THEN 'registered' ELSE 'posted' END,
  'actorId',d.created_by,'operationId',d.operation_id,'recoveryEpoch',d.review->'recoveryEpoch',
  'recordedAt',to_char(d.created_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),
  'input',d.request->'input','review',d.review,'eventId',d.event_id,'sourceSha256',d.source_sha256)
$sql$;
CREATE FUNCTION crest_private.legacy_digest183(d crest.legacy_settlements)
RETURNS text LANGUAGE sql STABLE SET search_path=pg_catalog,pg_temp SET TimeZone='UTC' SET DateStyle='ISO,YMD' AS $sql$
 SELECT encode(sha256(convert_to((to_jsonb(d)-'source_sha256')::text,'UTF8')),'hex')
$sql$;

-- No cent-by-cent expansion. Round the two prefixes independently using
-- integer quotient, including ties and the residual at the final cent.
CREATE FUNCTION crest_private.legacy_portion183(total bigint, amount bigint, lo bigint, hi bigint)
RETURNS bigint LANGUAGE sql IMMUTABLE STRICT SET search_path=pg_catalog,pg_temp AS $sql$
 SELECT (div(2::numeric*total*hi+amount,2::numeric*amount) -
   div(2::numeric*total*(lo-1)+amount,2::numeric*amount))::bigint
$sql$;
REVOKE ALL ON FUNCTION crest_private.legacy_part183(jsonb,date,date),
 crest_private.legacy_valid183(jsonb),
 crest_private.legacy_receipt183(crest.legacy_settlements),
 crest_private.legacy_digest183(crest.legacy_settlements),
 crest_private.legacy_portion183(bigint,bigint,bigint,bigint) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.legacy_part183(jsonb,date,date),
 crest_private.legacy_valid183(jsonb),
 crest_private.legacy_receipt183(crest.legacy_settlements),
 crest_private.legacy_digest183(crest.legacy_settlements),
 crest_private.legacy_portion183(bigint,bigint,bigint,bigint) TO crest_finance_account_owner,crest_finance_integrity_owner;
RESET ROLE;
