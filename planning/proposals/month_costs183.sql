-- Active work, moved drafts, boundary errors, cancellation references and
-- repeated files stay individually inspectable. A completed expense can
-- be folded into the proof only if the posted revision is still its head.
-- Compare against all documents, even later ones. This may retain more
-- detail, but a new cross-document match must invalidate an earlier review.
WITH possible AS MATERIALIZED (
 SELECT r.expense_id,max(r.revision) AS latest, count(*) AS revisions,
   bool_or((r.payload->>'paidOn')::date<=period.through_on) AS in_range
 FROM crest.expense_revisions r WHERE r.business_id=business GROUP BY r.expense_id
), files AS MATERIALIZED (
 SELECT r.expense_id,r.candidate#>>'{source,sha256}' AS sha
 FROM crest.expense_receipt_revisions r
 WHERE r.business_id=business AND r.candidate IS NOT NULL
), duplicated AS (
 SELECT sha FROM files GROUP BY sha HAVING count(DISTINCT expense_id)>1
 UNION SELECT o.file_sha256 FROM crest.supplier_bill_originals o WHERE o.business_id=business
), required AS (
 SELECT f.expense_id FROM files f JOIN duplicated d USING(sha)
 UNION
 SELECT (o.result->>'retainedExpenseId')::uuid FROM crest_private.operations o
 WHERE o.business_id=business AND o.command_type='finance.supplier_draft.cancel'
   AND o.state='committed' AND o.result->>'retainedExpenseId' IS NOT NULL
), classified AS MATERIALIZED (
 SELECT a.expense_id,
   (p.expense_revision=a.latest AND a.latest=a.revisions AND p.paid_on BETWEEN cutover AND period.through_on
     AND d.expense_id IS NULL) IS TRUE AS complete
 FROM possible a LEFT JOIN crest.posted_expenses p ON (p.business_id,p.expense_id)=(business,a.expense_id)
 LEFT JOIN required d ON d.expense_id=a.expense_id
 WHERE a.in_range OR p.incurred_on<=period.through_on
), revisions AS (
 SELECT r.expense_id,
  encode(sha256(convert_to(jsonb_agg(jsonb_build_object('businessId',r.business_id,'expenseId',r.expense_id,'revision',r.revision::text,'operationId',r.operation_id,'actorId',r.actor_id,'recordedAt',to_char(r.recorded_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),'payload',r.payload) ORDER BY r.revision)::text,'UTF8')),'hex') AS revision_digest
 FROM crest.expense_revisions r JOIN classified c ON r.expense_id=c.expense_id AND c.complete
 WHERE r.business_id=business GROUP BY r.expense_id
), receipts AS (
 SELECT r.expense_id,
   encode(sha256(convert_to(jsonb_agg(jsonb_build_object('receiptVersion',r.revision::text,'operationId',r.operation_id,'actorId',r.actor_id,'recordedAt',to_char(r.recorded_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),'reservation',r.reservation,'candidate',r.candidate) ORDER BY r.receipt_id,r.revision)::text,'UTF8')),'hex') AS receipt_digest
 FROM crest.expense_receipt_revisions r JOIN classified c ON r.expense_id=c.expense_id AND c.complete
 WHERE r.business_id=business GROUP BY r.expense_id
), fingerprints AS (
    SELECT p.expense_id, p.expense_id::text||':'||v.revision_digest||':'||
      encode(sha256(convert_to(to_jsonb(p)::text,'UTF8')),'hex')||':'||
      coalesce(r.receipt_digest,encode(sha256(convert_to('[]','UTF8')),'hex')) AS fingerprint
    FROM crest.posted_expenses p JOIN revisions v USING(expense_id) LEFT JOIN receipts r USING(expense_id)
    WHERE p.business_id=business
  ), numbered AS (
    SELECT row_number() OVER (ORDER BY expense_id) AS n, fingerprint
    FROM fingerprints
  ), pages AS (
    SELECT (n-1)/1024 AS page_number, count(*) AS items,
      encode(sha256(convert_to(string_agg(fingerprint,E'\n' ORDER BY n),'UTF8')),'hex') AS digest
    FROM numbered GROUP BY 1
  )
  SELECT ARRAY(SELECT expense_id FROM classified WHERE NOT complete ORDER BY expense_id LIMIT 10001),
    CASE WHEN count(*)>0 THEN jsonb_build_object(
    'profile','crest.period-close-posted-costs.v1',
    'count',coalesce(sum(items),0)::text,
    'sha256',encode(sha256(convert_to(coalesce(string_agg(digest,E'\n' ORDER BY page_number),''),'UTF8')),'hex')
  ) END INTO detailed,proof FROM pages;
