-- Held167 supplier and mixed expense/supplier original-file duplicate sources.
RESET ROLE;
DO $base$ BEGIN
 IF (SELECT count(*) FROM supabase_migrations.schema_migrations)<>166 OR to_regprocedure('crest_commands.read_fictional_period_close_cost_inventory_v3(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint)') IS NULL OR to_regprocedure('crest_private.require_supplier_original_source_writable(uuid,uuid)') IS NULL THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLOSE_DOCUMENT_DUPLICATE_BASE_REQUIRED';END IF;
END $base$;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.read_fictional_period_close_document_duplicates(
 credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,requested_period uuid,expected_generation bigint
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on SET timezone='UTC' SET datestyle='ISO, YMD' AS $documents$
DECLARE costs jsonb;duplicates jsonb;originals jsonb;groups jsonb;body jsonb;
BEGIN
 -- Both source families already take the common finance UPDATE fence.
 costs:=crest_commands.read_fictional_period_close_cost_inventory_v3($1,$2,$3,$4,$5,$6,$7,$8,$9,$10);
 duplicates:=crest_commands.read_fictional_period_close_cost_duplicates($1,$2,$3,$4,$5,$6,$7,$8,$9,$10);
 IF duplicates->>'costSourceSha256' IS DISTINCT FROM costs->>'sourceSha256' THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLOSE_DOCUMENT_DUPLICATE_SOURCE_REQUIRED';END IF;
 SELECT coalesce(jsonb_agg(jsonb_build_object('id',o.id,'billId',o.bill_id,'billRevision',o.bill_revision::text,'documentReference',o.document_reference,'sha256',o.file_sha256) ORDER BY o.id),'[]'::jsonb) INTO originals FROM crest.supplier_bill_originals o WHERE o.business_id=business AND EXISTS(SELECT FROM jsonb_array_elements(costs->'billRevisions')b WHERE b->>'billId'=o.bill_id::text);
 IF jsonb_array_length(originals)>2000 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='CLOSE_DOCUMENT_DUPLICATE_CAPACITY_REQUIRED';END IF;
 WITH expense_versions AS MATERIALIZED(SELECT value AS fact FROM jsonb_array_elements(costs->'expenseRevisions')),
 expense_heads AS(SELECT DISTINCT ON(fact->>'expenseId') fact FROM expense_versions ORDER BY fact->>'expenseId',(fact->>'revision')::bigint DESC),
 expense_facts AS(SELECT h.fact->>'expenseId' AS id,coalesce((SELECT v.fact FROM jsonb_array_elements(costs->'postedExpenses')p JOIN expense_versions v ON(v.fact->>'expenseId',v.fact->>'revision')=(p->>'expenseId',p->>'revision') WHERE p->>'expenseId'=h.fact->>'expenseId' AND p->>'paidOn'<=costs->>'throughOn'),h.fact) AS fact,EXISTS(SELECT FROM jsonb_array_elements(costs->'postedExpenses')p WHERE p->>'expenseId'=h.fact->>'expenseId' AND p->>'paidOn'<=costs->>'throughOn') AS posted FROM expense_heads h),
 receipt_heads AS(SELECT DISTINCT ON(value->'reservation'->>'receiptId') value AS receipt FROM jsonb_array_elements(duplicates->'receiptRevisions') ORDER BY value->'reservation'->>'receiptId',(value->>'receiptVersion')::bigint DESC),
 expense_files AS(SELECT r.receipt->'candidate'->'source'->>'sha256' AS sha,'expense'::text AS kind,e.id,e.fact->>'revision' AS revision,e.fact->>'operationId' AS operation,e.fact->'payload'->>'paidOn' AS on_date,e.fact->'payload'->>'amountCents' AS amount,e.fact->'payload'->>'description' AS description,e.posted,'expense_receipt'::text AS file_kind,r.receipt->'reservation'->>'receiptId' AS file_id FROM receipt_heads r JOIN expense_facts e ON e.id=r.receipt->'reservation'->>'expenseId' WHERE r.receipt->'candidate'->'source'->>'sha256' IS NOT NULL AND e.fact->'payload'->>'voided'='false' AND e.fact->'payload'->>'paidOn'<=costs->>'throughOn'),
 bill_versions AS MATERIALIZED(SELECT value AS fact FROM jsonb_array_elements(costs->'billRevisions')),
 bill_heads AS(SELECT DISTINCT ON(fact->>'billId') fact FROM bill_versions ORDER BY fact->>'billId',(fact->>'revision')::bigint DESC),
 bill_facts AS(SELECT h.fact->>'billId' AS id,coalesce((SELECT v.fact FROM jsonb_array_elements(costs->'postedBills')p JOIN bill_versions v ON(v.fact->>'billId',v.fact->>'revision')=(p->>'billId',p->>'revision') WHERE p->>'billId'=h.fact->>'billId' AND p->>'incurredOn'<=costs->>'throughOn'),h.fact) AS fact,EXISTS(SELECT FROM jsonb_array_elements(costs->'postedBills')p WHERE p->>'billId'=h.fact->>'billId' AND p->>'incurredOn'<=costs->>'throughOn') AS posted FROM bill_heads h WHERE NOT EXISTS(SELECT FROM jsonb_array_elements(costs->'supplierCancellations')c WHERE c->>'billId'=h.fact->>'billId')),
 bill_files AS(SELECT o->>'sha256' AS sha,'supplier_bill'::text AS kind,b.id,b.fact->>'revision' AS revision,b.fact->>'operationId' AS operation,b.fact->'payload'->>'incurredOn' AS on_date,b.fact->'payload'->>'grossCents' AS amount,b.fact->'payload'->>'purpose' AS description,b.posted,'supplier_original'::text AS file_kind,o->>'id' AS file_id FROM jsonb_array_elements(originals)o JOIN bill_facts b ON b.id=o->>'billId' WHERE b.fact->'payload'->>'incurredOn'<=costs->>'throughOn' AND b.fact->'payload'->>'documentReference'=o->>'documentReference'),
 all_files AS(SELECT * FROM expense_files UNION ALL SELECT * FROM bill_files),
 members AS(SELECT sha,kind,id,jsonb_build_object('kind',kind,'sourceId',id,'revision',revision,'operationId',operation,'on',on_date,'amountCents',amount,'description',description,'posted',posted,'files',jsonb_agg(jsonb_build_object('kind',file_kind,'id',file_id) ORDER BY file_kind COLLATE "C",file_id COLLATE "C")) AS member FROM all_files GROUP BY sha,kind,id,revision,operation,on_date,amount,description,posted),
 candidates AS(SELECT substr(sha,1,8)||'-'||substr(sha,9,4)||'-8'||substr(sha,14,3)||'-8'||substr(sha,18,3)||'-'||substr(sha,21,12) AS id,sha,CASE WHEN bool_or(kind='expense') THEN 'mixed_file' ELSE 'supplier_file' END AS kind,jsonb_agg(member ORDER BY members.kind COLLATE "C",members.id COLLATE "C") AS members FROM members GROUP BY sha HAVING count(*)>1 AND bool_or(kind='supplier_bill'))
 SELECT coalesce(jsonb_agg(jsonb_build_object('id',id,'sha256',sha,'kind',kind,'members',members) ORDER BY id COLLATE "C"),'[]'::jsonb) INTO groups FROM candidates;
 IF jsonb_array_length(groups)>1000 OR (SELECT count(DISTINCT value->>'id') FROM jsonb_array_elements(groups))<>jsonb_array_length(groups) THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='CLOSE_DOCUMENT_DUPLICATE_CAPACITY_REQUIRED';END IF;
 body:=jsonb_build_object('profile','crest.period-close-document-duplicates.v1','businessId',business,'periodId',requested_period,'periodGeneration',expected_generation::text,'costSourceSha256',costs->>'sourceSha256','expenseReceiptSourceSha256',duplicates->>'sourceSha256','receiptRevisions',duplicates->'receiptRevisions','supplierOriginals',originals,'groups',groups,'supplierAndMixedFilesRead',true,'completeDuplicateInventory',false,'completeExceptionInventory',false,'lockAuthorized',false);
 IF octet_length(body::text)>1048000 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='CLOSE_DOCUMENT_DUPLICATE_CAPACITY_REQUIRED';END IF;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 RETURN body||jsonb_build_object('sourceSha256',encode(sha256(convert_to(body::text,'UTF8')),'hex'));
END $documents$;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_period_close_document_duplicates(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
