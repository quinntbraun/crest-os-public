-- HELD150. Derived account-evidence review status; no posting or activation.
RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.read_fictional_period_close_balance_reviews(
 credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,
 period uuid,generation bigint
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $inventory$
DECLARE inventory jsonb;rows jsonb;body jsonb;
BEGIN
 inventory:=crest_commands.read_fictional_period_close_balance_controls_v3($1,$2,$3,$4,$5,$6,$7,$8,$9,$10);
 WITH items AS MATERIALIZED(
  SELECT value->>'accountId' AS id,jsonb_build_object('accountId',value->>'accountId','code',value->>'code','name',value->>'name','accountType',value->>'accountType','normalSide',value->>'normalSide','controlKind',value->'controlKind','reportRole',value->>'reportRole','requirement',value->>'requirement','bookCents',value->>'bookCents','sourceState',value->>'sourceState','asOfOn',inventory->>'asOfOn') AS snapshot
  FROM jsonb_array_elements(inventory->'rows') WHERE value->>'requirement' IN('debt_and_other_liabilities','tax_classification','assets_and_prepaids','transit')
 ),latest AS MATERIALIZED(
  SELECT DISTINCT ON(o.result->>'itemId')o.operation_id,o.result AS receipt FROM crest_private.operations o
  WHERE o.business_id=business AND o.command_type='finance.close_work_review.save' AND o.state='committed' AND o.result->>'periodId'=period::text AND o.result->>'itemKind'='balance_account'
  ORDER BY o.result->>'itemId',(o.result->>'reviewSequence')::bigint DESC
 ),joined AS MATERIALIZED(
  SELECT i.id,l.operation_id,l.receipt,i.snapshot,coalesce(l.operation_id IS NOT NULL AND l.receipt->>'operationId'=l.operation_id::text AND l.receipt->>'businessId'=business::text
   AND l.receipt->>'periodGeneration'=generation::text AND l.receipt->>'workflowSha256'=inventory->>'sourceSha256' AND l.receipt->'item'=i.snapshot,false) AS current_source FROM items i LEFT JOIN latest l ON l.receipt->>'itemId'=i.id
 ) SELECT coalesce(jsonb_agg(jsonb_build_object('accountId',j.id,'reviewOperationId',j.operation_id,'reviewSequence',coalesce(j.receipt->>'reviewSequence','0'),'decision',j.receipt->>'decision',
  'sourceCurrent',j.current_source,'verified',j.current_source AND j.receipt->>'decision'='verified' AND j.snapshot->>'sourceState' IN('matched','kernel_verified')) ORDER BY j.id),'[]'::jsonb) INTO rows FROM joined j;
 body:=jsonb_build_object('schemaVersion',1,'businessId',business,'periodId',period,'periodGeneration',generation::text,'balanceSourceSha256',inventory->>'sourceSha256','rows',rows,'completeExceptionInventory',false,'lockAuthorized',false);
 IF octet_length(body::text)>1048576 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='CLOSE_BALANCE_REVIEW_CAPACITY_REQUIRED';END IF;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 RETURN body||jsonb_build_object('sourceSha256',encode(sha256(convert_to(body::text,'UTF8')),'hex'));
END $inventory$;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_period_close_balance_reviews(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
