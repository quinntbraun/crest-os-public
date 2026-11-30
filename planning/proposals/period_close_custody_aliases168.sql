-- Candidate168 custody alias-history calculation. No inference from equal amounts.
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.period_close_custody_aliases_v168(source jsonb) RETURNS jsonb LANGUAGE plpgsql IMMUTABLE SET search_path=pg_catalog,pg_temp AS $aliases$
DECLARE action jsonb;link jsonb;alias_row jsonb;canonical_row jsonb;left_content jsonb;right_content jsonb;envelope jsonb;review jsonb;item jsonb;links jsonb:='[]';observations jsonb:='[]';released text[]:='{}';action_ids text[]:='{}';alias_ids text[]:='{}';ignored text[]:='{}';invalidated text[]:='{}';unresolved text[]:='{}';field text;previous_sequence numeric:=0;current_link boolean;left_total numeric;right_total numeric;
BEGIN
 IF source->'schemaVersion' IS DISTINCT FROM '5'::jsonb OR source->'aliasSourceRead' IS DISTINCT FROM 'true'::jsonb OR jsonb_typeof(source->'aliasSequence') IS DISTINCT FROM 'string' OR source->>'aliasSequence'!~'^(0|[1-9][0-9]{0,18})$' OR(source->>'aliasSequence')::numeric>9223372036854775807 OR jsonb_typeof(source->'aliasActions') IS DISTINCT FROM 'array' OR jsonb_array_length(source->'aliasActions')>10000 OR jsonb_typeof(source->'envelopes') IS DISTINCT FROM 'array' OR jsonb_array_length(source->'envelopes')>1000 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_ALIAS_SOURCE_REQUIRED';END IF;
 IF EXISTS(SELECT FROM jsonb_array_elements(source->'envelopes')e GROUP BY jsonb_build_array(source->'channelId',e#>'{snapshot,channel,providerNamespace}',e#>'{snapshot,receipt,identity,namespace}',e#>'{snapshot,receipt,identity,id}') HAVING count(*)>1) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_ALIAS_IDENTITY_REQUIRED';END IF;
 FOR action IN SELECT x FROM jsonb_array_elements(source->'aliasActions')x LOOP
  IF action->'schemaVersion' IS DISTINCT FROM '1'::jsonb OR action->'businessId' IS DISTINCT FROM source->'businessId' OR jsonb_typeof(action->'sequence') IS DISTINCT FROM 'string' OR action->>'sequence'!~'^[1-9][0-9]{0,18}$' OR(action->>'sequence')::numeric<=previous_sequence OR(action->>'sequence')::numeric>(source->>'aliasSequence')::numeric OR action->>'actionId'=ANY(action_ids) OR action->>'actionKind' NOT IN('link','release') OR jsonb_typeof(action->'actionKind') IS DISTINCT FROM 'string' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_ALIAS_HISTORY_REQUIRED';END IF;
  FOREACH field IN ARRAY ARRAY['actionId','operationId','recoveryEpoch','aliasEnvelopeId','aliasRevisionId','canonicalEnvelopeId','canonicalRevisionId'] LOOP IF jsonb_typeof(action->field) IS DISTINCT FROM 'string' OR action->>field!~'^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_ALIAS_HISTORY_REQUIRED';END IF;END LOOP;
  IF(action#>'{body,reference,actionId}',action#>'{body,reference,operationId}',action#>'{body,reference,recoveryEpoch}') IS DISTINCT FROM(action->'actionId',action->'operationId',action->'recoveryEpoch') THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_ALIAS_HISTORY_REQUIRED';END IF;
  FOREACH field IN ARRAY ARRAY['actionKind','aliasEnvelopeId','aliasRevisionId','canonicalEnvelopeId','canonicalRevisionId','targetLinkId'] LOOP IF action#>ARRAY['body',field] IS DISTINCT FROM action->field THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_ALIAS_HISTORY_REQUIRED';END IF;END LOOP;
  IF NOT EXISTS(SELECT FROM jsonb_array_elements(source->'envelopes')e WHERE e->'envelopeId'=action->'aliasEnvelopeId') OR NOT EXISTS(SELECT FROM jsonb_array_elements(source->'envelopes')e WHERE e->'envelopeId'=action->'canonicalEnvelopeId') THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_ALIAS_HISTORY_REQUIRED';END IF;
  previous_sequence:=(action->>'sequence')::numeric;action_ids:=array_append(action_ids,action->>'actionId');
  IF action->>'actionKind'='link' THEN
   IF action->'targetLinkId' IS DISTINCT FROM 'null'::jsonb THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_ALIAS_HISTORY_REQUIRED';END IF;links:=links||jsonb_build_array(action);
  ELSE
   SELECT x INTO link FROM jsonb_array_elements(links)x WHERE x->'actionId'=action->'targetLinkId';
   IF link IS NULL OR link->>'actionId'=ANY(released) OR(link->'aliasEnvelopeId',link->'aliasRevisionId',link->'canonicalEnvelopeId',link->'canonicalRevisionId') IS DISTINCT FROM(action->'aliasEnvelopeId',action->'aliasRevisionId',action->'canonicalEnvelopeId',action->'canonicalRevisionId') THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_ALIAS_HISTORY_REQUIRED';END IF;
   released:=array_append(released,link->>'actionId');
  END IF;
 END LOOP;
 FOR link IN SELECT x FROM jsonb_array_elements(links)x WHERE NOT(x->>'actionId'=ANY(released)) LOOP
  IF link->>'aliasEnvelopeId'=ANY(alias_ids) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_ALIAS_CHAIN_REQUIRED';END IF;alias_ids:=array_append(alias_ids,link->>'aliasEnvelopeId');
 END LOOP;
 FOR link IN SELECT x FROM jsonb_array_elements(links)x WHERE NOT(x->>'actionId'=ANY(released)) LOOP
  IF link->>'canonicalEnvelopeId'=ANY(alias_ids) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_ALIAS_CHAIN_REQUIRED';END IF;
  SELECT e INTO alias_row FROM jsonb_array_elements(source->'envelopes')e WHERE e->'envelopeId'=link->'aliasEnvelopeId';SELECT e INTO canonical_row FROM jsonb_array_elements(source->'envelopes')e WHERE e->'envelopeId'=link->'canonicalEnvelopeId';
  IF alias_row->'activeMatch' IS DISTINCT FROM 'null'::jsonb THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_ALIAS_HISTORY_REQUIRED';END IF;
  current_link:=(alias_row#>'{snapshot,reference,revisionId}',canonical_row#>'{snapshot,reference,revisionId}') IS NOT DISTINCT FROM(link->'aliasRevisionId',link->'canonicalRevisionId');
  IF current_link THEN
   left_content:=alias_row#>'{snapshot,receipt,content}';right_content:=canonical_row#>'{snapshot,receipt,content}';
   IF left_content->>'providerStatus' IS DISTINCT FROM 'confirmed' OR right_content->>'providerStatus' IS DISTINCT FROM 'confirmed' OR(left_content->'externalOn',left_content->'signedCents') IS DISTINCT FROM(right_content->'externalOn',right_content->'signedCents') OR alias_row#>'{snapshot,unknownAllocationCount}' IS DISTINCT FROM '0'::jsonb OR canonical_row#>'{snapshot,unknownAllocationCount}' IS DISTINCT FROM '0'::jsonb OR(link#>'{proof,signedCents}',link#>'{proof,externalOn}') IS DISTINCT FROM(left_content->'signedCents',left_content->'externalOn') THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_ALIAS_PROOF_REQUIRED';END IF;
   FOREACH field IN ARRAY ARRAY['business','personal'] LOOP
    SELECT coalesce(sum((x->>'signedCents')::numeric),0) INTO left_total FROM jsonb_array_elements(left_content->'allocations')x WHERE x->>'scope'=field;
    SELECT coalesce(sum((x->>'signedCents')::numeric),0) INTO right_total FROM jsonb_array_elements(right_content->'allocations')x WHERE x->>'scope'=field;
    IF left_total<>right_total OR(left_total::text) IS DISTINCT FROM(link#>>ARRAY['proof',CASE WHEN field='business' THEN 'businessCents' ELSE 'excludedPersonalCents' END]) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_ALIAS_PROOF_REQUIRED';END IF;
   END LOOP;
   ignored:=array_append(ignored,link->>'aliasEnvelopeId');
  ELSE unresolved:=array_append(unresolved,link->>'aliasEnvelopeId');END IF;
  observations:=observations||jsonb_build_array(jsonb_build_object('actionId',link->'actionId','aliasEnvelopeId',link->'aliasEnvelopeId','canonicalEnvelopeId',link->'canonicalEnvelopeId','current',current_link));
 END LOOP;
 FOR envelope IN SELECT x FROM jsonb_array_elements(source->'envelopes')x LOOP
  review:=envelope#>'{activeMatch,body,aliasReview}';IF review IS NULL THEN CONTINUE;END IF;
  IF(review->>'sequence')::numeric>(source->>'aliasSequence')::numeric OR jsonb_typeof(review->'linkIds') IS DISTINCT FROM 'array' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_ALIAS_REVIEW_REQUIRED';END IF;
  FOR item IN SELECT x FROM jsonb_array_elements(review->'linkIds')x LOOP
   SELECT x INTO link FROM jsonb_array_elements(links)x WHERE x->'actionId'=item;
   IF link IS NULL OR(link->>'sequence')::numeric>(review->>'sequence')::numeric OR(link->'canonicalEnvelopeId',link->'canonicalRevisionId') IS DISTINCT FROM(envelope->'envelopeId',envelope#>'{activeMatch,revisionId}') OR EXISTS(SELECT FROM jsonb_array_elements(source->'aliasActions')a WHERE a->>'actionKind'='release' AND a->'targetLinkId'=item AND(a->>'sequence')::numeric<=(review->>'sequence')::numeric) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_ALIAS_REVIEW_REQUIRED';END IF;
   IF NOT EXISTS(SELECT FROM jsonb_array_elements(observations)o WHERE o->'actionId'=item AND o->'current'='true'::jsonb) THEN invalidated:=array_append(invalidated,envelope->>'envelopeId');END IF;
  END LOOP;
 END LOOP;
 RETURN jsonb_build_object('canonicalEnvelopes',(SELECT coalesce(jsonb_agg(e ORDER BY n),'[]'::jsonb) FROM jsonb_array_elements(source->'envelopes') WITH ORDINALITY t(e,n) WHERE NOT(e->>'envelopeId'=ANY(ignored))),'duplicateObservations',observations,'invalidatedEnvelopeIds',(SELECT coalesce(jsonb_agg(x ORDER BY x),'[]'::jsonb) FROM(SELECT DISTINCT unnest(invalidated) AS x)q),'unresolvedAliasEnvelopeIds',(SELECT coalesce(jsonb_agg(x ORDER BY x),'[]'::jsonb) FROM(SELECT DISTINCT unnest(unresolved) AS x)q),'linkedObservationCount',cardinality(ignored),'sourceCompletenessVerified',false,'closeAuthorized',false);
END $aliases$;
REVOKE ALL ON FUNCTION crest_private.period_close_custody_aliases_v168(jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.period_close_custody_aliases_v168(jsonb) TO crest_finance_account_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
