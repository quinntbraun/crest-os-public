-- Held167 authoritative known cost duplicate groups for retained owner decisions.
RESET ROLE;
DO $base$ BEGIN
 IF (SELECT count(*) FROM supabase_migrations.schema_migrations)<>166 OR to_regprocedure('crest_commands.read_fictional_period_close_cost_duplicates(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint)') IS NULL THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLOSE_DUPLICATE_GROUP_BASE_REQUIRED';END IF;
END $base$;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_private.close_cost_duplicate_groups(costs jsonb,duplicates jsonb) RETURNS jsonb LANGUAGE plpgsql IMMUTABLE SET search_path=pg_catalog,pg_temp AS $groups$
DECLARE result jsonb;
BEGIN
 IF costs->>'profile' IS DISTINCT FROM 'crest.period-close-cost-inventory.v2' OR duplicates->>'profile' IS DISTINCT FROM 'crest.period-close-cost-duplicates.v1' OR duplicates->>'businessId' IS DISTINCT FROM costs->>'businessId' OR duplicates->>'periodId' IS DISTINCT FROM costs->>'periodId' OR duplicates->>'periodGeneration' IS DISTINCT FROM costs->>'periodGeneration' OR duplicates->>'costSourceSha256' IS DISTINCT FROM costs->>'sourceSha256' THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLOSE_DUPLICATE_GROUP_SCOPE_REQUIRED';END IF;
 WITH expense_versions AS MATERIALIZED(SELECT value AS fact FROM jsonb_array_elements(costs->'expenseRevisions')),
 expense_heads AS(SELECT DISTINCT ON(fact->>'expenseId') fact FROM expense_versions ORDER BY fact->>'expenseId',(fact->>'revision')::bigint DESC),
 expense_facts AS(SELECT h.fact->>'expenseId' AS id,coalesce((SELECT v.fact FROM jsonb_array_elements(costs->'postedExpenses')p JOIN expense_versions v ON(v.fact->>'expenseId',v.fact->>'revision')=(p->>'expenseId',p->>'revision') WHERE p->>'expenseId'=h.fact->>'expenseId' AND p->>'paidOn'<=costs->>'throughOn'),h.fact) AS fact,EXISTS(SELECT FROM jsonb_array_elements(costs->'postedExpenses')p WHERE p->>'expenseId'=h.fact->>'expenseId' AND p->>'paidOn'<=costs->>'throughOn') AS posted FROM expense_heads h),
 receipt_heads AS(SELECT DISTINCT ON(value->'reservation'->>'receiptId') value AS receipt FROM jsonb_array_elements(duplicates->'receiptRevisions') ORDER BY value->'reservation'->>'receiptId',(value->>'receiptVersion')::bigint DESC),
 file_facts AS(SELECT r.receipt->'candidate'->'source'->>'sha256' AS sha,r.receipt->'reservation'->>'receiptId' AS receipt_id,e.id,e.fact,e.posted FROM receipt_heads r JOIN expense_facts e ON e.id=r.receipt->'reservation'->>'expenseId' WHERE r.receipt->'candidate'->'source'->>'sha256' IS NOT NULL AND e.fact->'payload'->>'voided'='false' AND e.fact->'payload'->>'paidOn'<=costs->>'throughOn'),
 file_members AS(SELECT sha,id,min(receipt_id COLLATE "C") AS minimum_receipt,jsonb_build_object('sourceId',id,'revision',fact->>'revision','operationId',fact->>'operationId','on',fact->'payload'->>'paidOn','amountCents',fact->'payload'->>'amountCents','description',fact->'payload'->>'description','posted',posted,'receiptIds',jsonb_agg(receipt_id ORDER BY receipt_id COLLATE "C")) AS member FROM file_facts GROUP BY sha,id,fact,posted),
 file_groups AS(SELECT jsonb_build_object('id',min(minimum_receipt COLLATE "C"),'kind','receipt_file','sourceSha256',sha,'vendor',NULL,'documentReference',NULL,'members',jsonb_agg(member ORDER BY id COLLATE "C")) AS candidate FROM file_members GROUP BY sha HAVING count(*)>1),
 bill_versions AS MATERIALIZED(SELECT value AS fact FROM jsonb_array_elements(costs->'billRevisions')),
 bill_heads AS(SELECT DISTINCT ON(fact->>'billId') fact FROM bill_versions ORDER BY fact->>'billId',(fact->>'revision')::bigint DESC),
 bill_facts AS(SELECT h.fact->>'billId' AS id,coalesce((SELECT v.fact FROM jsonb_array_elements(costs->'postedBills')p JOIN bill_versions v ON(v.fact->>'billId',v.fact->>'revision')=(p->>'billId',p->>'revision') WHERE p->>'billId'=h.fact->>'billId' AND p->>'incurredOn'<=costs->>'throughOn'),h.fact) AS fact,EXISTS(SELECT FROM jsonb_array_elements(costs->'postedBills')p WHERE p->>'billId'=h.fact->>'billId' AND p->>'incurredOn'<=costs->>'throughOn') AS posted FROM bill_heads h),
 bill_members AS(SELECT id,fact->'payload'->>'vendor' COLLATE "C" AS vendor,fact->'payload'->>'documentReference' COLLATE "C" AS document,jsonb_build_object('sourceId',id,'revision',fact->>'revision','operationId',fact->>'operationId','on',fact->'payload'->>'incurredOn','amountCents',fact->'payload'->>'grossCents','description',fact->'payload'->>'purpose','posted',posted,'receiptIds','[]'::jsonb) AS member FROM bill_facts WHERE fact->'payload'->>'incurredOn'<=costs->>'throughOn' AND fact->'payload'->>'vendor' IS NOT NULL AND fact->'payload'->>'documentReference' IS NOT NULL),
 bill_groups AS(SELECT jsonb_build_object('id',min(id COLLATE "C"),'kind','supplier_document','sourceSha256',NULL,'vendor',vendor,'documentReference',document,'members',jsonb_agg(member ORDER BY id COLLATE "C")) AS candidate FROM bill_members GROUP BY vendor,document HAVING count(*)>1),
 candidates AS(SELECT candidate FROM file_groups UNION ALL SELECT candidate FROM bill_groups)
 SELECT coalesce(jsonb_agg(candidate ORDER BY(candidate->>'id') COLLATE "C"),'[]'::jsonb) INTO result FROM candidates;
 IF jsonb_array_length(result)>1000 OR (SELECT count(DISTINCT value->>'id') FROM jsonb_array_elements(result))<>jsonb_array_length(result) OR octet_length(result::text)>1048000 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='CLOSE_DUPLICATE_GROUP_CAPACITY_REQUIRED';END IF;
 RETURN result;
END $groups$;
REVOKE ALL ON FUNCTION crest_private.close_cost_duplicate_groups(jsonb,jsonb) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_account_owner;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.read_fictional_period_close_cost_duplicate_groups(
 credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,requested_period uuid,expected_generation bigint
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on SET timezone='UTC' SET datestyle='ISO, YMD' AS $read$
DECLARE costs jsonb;duplicates jsonb;groups jsonb;body jsonb;
BEGIN
 -- Existing collectors acquire UPDATE before any shared-only opening readers.
 costs:=crest_commands.read_fictional_period_close_cost_inventory_v2($1,$2,$3,$4,$5,$6,$7,$8,$9,$10);
 duplicates:=crest_commands.read_fictional_period_close_cost_duplicates($1,$2,$3,$4,$5,$6,$7,$8,$9,$10);
 groups:=crest_private.close_cost_duplicate_groups(costs,duplicates);
 body:=jsonb_build_object('profile','crest.period-close-cost-duplicate-groups.v1','businessId',business,'periodId',requested_period,'periodGeneration',expected_generation::text,'costSourceSha256',costs->>'sourceSha256','duplicateSourceSha256',duplicates->>'sourceSha256','groups',groups,'completeDuplicateInventory',false,'completeExceptionInventory',false,'reviewRecorded',false,'lockAuthorized',false);
 IF octet_length(body::text)>1048000 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='CLOSE_DUPLICATE_GROUP_CAPACITY_REQUIRED';END IF;
 RETURN body||jsonb_build_object('sourceSha256',encode(sha256(convert_to(body::text,'UTF8')),'hex'));
END $read$;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_period_close_cost_duplicate_groups(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
