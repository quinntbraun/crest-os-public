-- Held167: prospective review evidence membership in the month-end inventory.
RESET ROLE;
DO $base$ BEGIN
 IF (SELECT count(*) FROM supabase_migrations.schema_migrations)<>166 OR to_regprocedure('crest_commands.read_fictional_period_close_custody_reviews(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint)') IS NULL OR to_regclass('crest.owner_external_evidence_order_heads') IS NULL THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLOSE_ORDERED_CUSTODY_BASE_REQUIRED';END IF;
END $base$;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.read_fictional_period_close_custody_reviews_v2(credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,requested_period uuid,expected_generation bigint) RETURNS jsonb
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on SET timezone='UTC' SET datestyle='ISO, YMD' AS $inventory$
DECLARE prior jsonb;body jsonb;row jsonb;binding jsonb;original jsonb;heads jsonb;actual jsonb;reviews jsonb:='[]';h crest.owner_external_evidence_order_heads;point text;
BEGIN
 -- The original inventory performs identity, period/generation and capacity
 -- checks and retains the exclusive finance fence for this complete read.
 prior:=crest_commands.read_fictional_period_close_custody_reviews($1,$2,$3,$4,$5,$6,$7,$8,$9,$10);
 FOR row IN SELECT value FROM jsonb_array_elements(prior->'reviews') LOOP
  IF row->>'family'='initial' THEN SELECT evidence_order_binding INTO binding FROM crest.owner_custody_initial_reviews WHERE business_id=business AND id=(row->'receipt'->>'reviewId')::uuid;
  ELSE SELECT evidence_order_binding INTO binding FROM crest.owner_custody_interval_reviews WHERE business_id=business AND id=(row->'receipt'->>'reviewId')::uuid;END IF;
  IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLOSE_ORDERED_CUSTODY_SOURCE_REQUIRED';END IF;
  heads:=NULL;
  IF binding IS NOT NULL THEN
   SELECT * INTO STRICT h FROM crest.owner_external_evidence_order_heads WHERE business_id=business;
   IF binding->>'ordinal'='0' THEN point:=h.baseline_sha256;ELSE SELECT entry_sha256 INTO point FROM crest.owner_external_evidence_order_entries WHERE business_id=business AND ordinal=(binding->>'ordinal')::bigint;END IF;
   IF binding->>'baselineId' IS DISTINCT FROM h.baseline_id::text OR point IS NULL OR binding->>'evidenceSha256' IS DISTINCT FROM point
    OR binding->>'bindingSha256' IS DISTINCT FROM encode(sha256(convert_to((binding-'bindingSha256')::text,'UTF8')),'hex')
    OR (binding->>'businessId',binding->>'reviewKind',binding->>'reviewId',binding->>'operationId',binding->>'recoveryEpoch',binding->>'channelId',binding->>'sourceInventorySha256') IS DISTINCT FROM(business::text,row->>'family',row->'receipt'->>'reviewId',row->'receipt'->>'operationId',row->'receipt'->>'recoveryEpoch',row->'receipt'->'body'->'interval'->>'channelId',row->'receipt'->'sourceSnapshot'->>'sourceInventorySha256') THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLOSE_ORDERED_CUSTODY_BINDING_REQUIRED';END IF;
   SELECT coalesce(jsonb_agg(jsonb_build_object('envelopeId',r.envelope_id,'revisionId',r.id) ORDER BY r.envelope_id),'[]'::jsonb) INTO heads FROM(
    SELECT DISTINCT ON(r.envelope_id) r.envelope_id,r.id FROM crest.owner_external_evidence_order_entries e
    JOIN crest.owner_external_evidence_revisions r ON(r.business_id,r.id)=(e.business_id,e.revision_id)
    JOIN crest.owner_external_envelopes root ON(root.business_id,root.id)=(r.business_id,r.envelope_id)
    WHERE e.business_id=business AND root.channel_id=(binding->>'channelId')::uuid AND(e.ordinal IS NULL OR e.ordinal<=(binding->>'ordinal')::bigint)
    ORDER BY r.envelope_id,r.sequence DESC
   )r;
   original:=CASE WHEN row->>'family'='initial' THEN row->'receipt'->'sourceSnapshot'->'intervalSource' ELSE row->'receipt'->'sourceSnapshot' END;
   SELECT coalesce(jsonb_agg(jsonb_build_object('envelopeId',e->>'envelopeId','revisionId',e->'snapshot'->'reference'->>'revisionId') ORDER BY e->>'envelopeId'),'[]'::jsonb) INTO actual FROM jsonb_array_elements(original->'envelopes')e;
   IF heads IS DISTINCT FROM actual THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLOSE_ORDERED_CUSTODY_MEMBERSHIP_REQUIRED';END IF;
  END IF;
  reviews:=reviews||jsonb_build_array(row||jsonb_build_object('evidenceOrder',jsonb_build_object('binding',binding,'heads',heads)));
 END LOOP;
 body:=(prior-'sourceSha256')||jsonb_build_object('profile','crest.period-close-custody-reviews.v2','legacySourceSha256',prior->>'sourceSha256','reviews',reviews);
 IF octet_length(body::text)>1048000 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='CLOSE_CUSTODY_CAPACITY_REQUIRED';END IF;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 RETURN body||jsonb_build_object('sourceSha256',encode(sha256(convert_to(body::text,'UTF8')),'hex'));
END $inventory$;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_period_close_custody_reviews_v2(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
