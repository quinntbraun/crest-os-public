-- Held166 read-only owner review history on exact registered165.
-- No source schema/registry adoption or period-close authority is implied.
RESET ROLE;
DO $baseline$ BEGIN
 IF (SELECT count(*) FROM supabase_migrations.schema_migrations)<>165 OR NOT EXISTS(SELECT FROM supabase_migrations.schema_migrations WHERE version='20270525185000' AND name='owner_custody_interval_reviews') OR to_regclass('crest.owner_custody_interval_reviews') IS NULL OR to_regprocedure('crest_commands.read_fictional_owner_custody_interval_review_history(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint)') IS NOT NULL THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='CUSTODY_INTERVAL_HISTORY_BASELINE_REQUIRED';END IF;
END $baseline$;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.read_fictional_owner_custody_interval_review_history(credential_hash bytea,expected_session uuid,expected_actor uuid,expected_issuer text,expected_subject uuid,expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,requested_channel uuid,before_sequence bigint) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $history$
DECLARE rows jsonb;has_more boolean;result jsonb;
BEGIN
 IF requested_channel IS NULL OR before_sequence IS NOT NULL AND before_sequence<1 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_INTERVAL_HISTORY_INPUT_REQUIRED';END IF;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 PERFORM set_config('crest.business_id',requested_business::text,true);
 WITH candidates AS MATERIALIZED(
  SELECT r.* FROM crest.owner_custody_interval_reviews r WHERE r.business_id=requested_business AND r.channel_id=requested_channel AND(before_sequence IS NULL OR r.sequence<before_sequence) ORDER BY r.sequence DESC LIMIT 26
 ),page AS(SELECT * FROM candidates ORDER BY sequence DESC LIMIT 25)
 SELECT coalesce((SELECT jsonb_agg(jsonb_build_object('reviewId',id,'operationId',operation_id,'recoveryEpoch',recovery_epoch,'sequence',sequence::text,'channelId',channel_id,'fromExclusiveOn',from_exclusive_on::text,'throughOn',through_on::text,'priorReviewId',prior_review_id,'predecessorReviewId',predecessor_review_id,'reason',body->>'reason','createdAt',to_char(created_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"')) ORDER BY sequence DESC) FROM page),'[]'::jsonb),(SELECT count(*)>25 FROM candidates) INTO rows,has_more;
 result:=jsonb_build_object('schemaVersion',1,'businessId',requested_business,'channelId',requested_channel,'beforeSequence',before_sequence::text,'rows',rows,'hasMore',has_more);
 IF octet_length(result::text)>262144 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='CUSTODY_INTERVAL_HISTORY_LIMIT';END IF;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 RETURN result;
END $history$;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_owner_custody_interval_review_history(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
GRANT EXECUTE ON FUNCTION crest_commands.read_fictional_owner_custody_interval_review_history(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint) TO crest_finance_preview;
