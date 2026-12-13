-- Keep the all-or-nothing v1 history command for historical clients. New
-- readers page *current purchases*, retaining the complete correction chain
-- of every returned purchase. Filtering individual revisions loses voids and
-- double counts purchases whose paid date changed.
SET LOCAL ROLE crest_schema_owner;
CREATE INDEX expense_paid_directory ON crest.expense_revisions
  (business_id, (payload->>'paidOn') DESC, expense_id DESC, revision DESC);

GRANT SELECT (business_id,expense_id,expense_revision) ON crest.posted_expenses TO crest_expense_owner;
CREATE POLICY expense_register_posting ON crest.posted_expenses FOR SELECT TO crest_expense_owner
  USING (business_id=nullif(current_setting('crest.business_id',true),'')::uuid);
GRANT CREATE ON SCHEMA crest_commands TO crest_expense_owner;
RESET ROLE;
SET LOCAL ROLE crest_expense_owner;

CREATE FUNCTION crest_commands.read_expense_register(
  credential_hash bytea, expected_session uuid, expected_actor uuid, expected_issuer text,
  expected_subject uuid, expected_provider_session uuid, provider_valid_until timestamptz, requested_business uuid,
  search_text text, after_day text, after_expense uuid, target_expense uuid, from_day text, through_day text
) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $register$
DECLARE context jsonb; result jsonb; handoff boolean:=from_day IS NOT NULL;
        page_size integer:=CASE WHEN handoff THEN 400 ELSE 25 END;
BEGIN
  PERFORM set_config('crest.business_id','',true),set_config('crest.actor_id','',true),set_config('crest.operation_id','',true);
  context:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
  IF search_text IS NULL OR length(search_text)>200 OR search_text ~ '[[:cntrl:]]'
    OR (after_expense IS NULL)<>(after_day IS NULL)
    OR after_day IS NOT NULL AND (after_day !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' OR to_char(after_day::date,'YYYY-MM-DD')<>after_day)
    OR handoff<>(through_day IS NOT NULL)
    OR handoff AND (from_day>through_day OR search_text<>'' OR from_day !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
        OR through_day !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' OR to_char(from_day::date,'YYYY-MM-DD')<>from_day
        OR to_char(through_day::date,'YYYY-MM-DD')<>through_day)
    OR target_expense IS NOT NULL AND (search_text<>'' OR after_expense IS NOT NULL OR handoff)
  THEN RAISE EXCEPTION 'EXPENSE_REGISTER_INPUT_REQUIRED'; END IF;
  PERFORM set_config('crest.business_id',context->>'businessId',true),set_config('crest.actor_id',context->>'actorId',true);

  -- Limit the work and the wire size independently. Never truncate a chain.
  -- The ordered boundary is exclusive; edits cannot land inside this statement.
  WITH candidates AS MATERIALIZED (
    SELECT r.expense_id,r.revision,r.payload->>'paidOn' AS day
    FROM crest.expense_revisions r
    WHERE r.business_id=requested_business
      AND (target_expense IS NULL OR r.expense_id=target_expense)
      AND (r.payload->>'paidOn') BETWEEN coalesce(from_day,'0001-01-01') AND coalesce(through_day,'9999-12-31')
      AND ROW(r.payload->>'paidOn',r.expense_id)<ROW(coalesce(after_day,'9999-12-32'),coalesce(after_expense,'ffffffff-ffff-ffff-ffff-ffffffffffff'::uuid))
      AND NOT EXISTS (SELECT FROM crest.expense_revisions n
          WHERE (n.business_id,n.expense_id)=(r.business_id,r.expense_id) AND n.revision>r.revision)
      AND (search_text='' OR NOT EXISTS(
          SELECT FROM regexp_split_to_table(lower(search_text),'[[:space:]]+') term
          WHERE strpos(lower(concat_ws(' ',r.payload->>'description',r.payload->>'vendor',r.payload->>'category')),term)=0))
    ORDER BY r.payload->>'paidOn' DESC,r.expense_id DESC LIMIT page_size+1
  ), ranked AS MATERIALIZED (
    SELECT c.*,sum(c.revision) OVER (ORDER BY c.day DESC,c.expense_id DESC) AS cumulative
    FROM candidates c ORDER BY c.day DESC,c.expense_id DESC LIMIT page_size
  ), selected AS MATERIALIZED (
    SELECT r.* FROM ranked r WHERE cumulative<=1000
  ), page AS MATERIALIZED (
    SELECT s.day,s.expense_id,h.revision,crest_private.expense_projection(h) AS image
    FROM selected s JOIN crest.expense_revisions h ON (h.business_id,h.expense_id)=(requested_business,s.expense_id)
  ), sizes AS (
    SELECT (SELECT count(*) FROM candidates) AS matched,(SELECT count(*) FROM selected) AS included
  )
  SELECT jsonb_build_object(
    'schemaVersion',1,'businessId',requested_business,
    'rows',coalesce((SELECT jsonb_agg(image ORDER BY day DESC,expense_id DESC,revision) FROM page),'[]'::jsonb),
    'posted',coalesce((SELECT jsonb_agg(s.expense_id ORDER BY s.expense_id) FROM selected s JOIN crest.posted_expenses p
       ON (p.business_id,p.expense_id,p.expense_revision)=(requested_business,s.expense_id,s.revision)),'[]'::jsonb),
    'hasMore',matched>included,
    'revisionCount',CASE WHEN handoff AND (after_expense IS NULL OR matched=included)
        THEN (SELECT count(*)::text FROM crest.expense_revisions WHERE business_id=requested_business) END
  ) INTO result FROM sizes;
  IF result IS NULL OR (result->>'hasMore')::boolean AND jsonb_array_length(result->'rows')=0
     OR octet_length(result::text)>7340032 THEN RAISE EXCEPTION 'EXPENSE_REGISTER_CAPACITY_REVIEW_REQUIRED'; END IF;
  RETURN result;
END $register$;
REVOKE ALL ON FUNCTION crest_commands.read_expense_register(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,text,text,uuid,uuid,text,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.read_expense_register(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,text,text,uuid,uuid,text,text) TO crest_web;
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_expense_owner;
RESET ROLE;
