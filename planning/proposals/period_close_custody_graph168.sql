-- Candidate168: independently reconstruct documented custody clearing and timing.
-- Input must be the authenticated retained source inventory; no close authority.
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.period_close_custody_graph_v168(source jsonb,decisions jsonb,initial_boundary jsonb DEFAULT NULL) RETURNS jsonb LANGUAGE plpgsql IMMUTABLE SET search_path=pg_catalog,pg_temp AS $graph$
DECLARE aliases jsonb;decomposition jsonb;components jsonb;envelope jsonb;snapshot jsonb;content jsonb;active_match jsonb;allocation jsonb;slice_row jsonb;claim jsonb;component jsonb;funding jsonb;part jsonb;decision jsonb;boundary jsonb;row_data jsonb;math_input jsonb;calculation jsonb;ordinary jsonb;clears jsonb:='[]';personal_ranges jsonb:='[]';graph jsonb:='[]';settlements jsonb;gaps jsonb:='[]';unresolved text[]:='{}';seen_timing text[]:='{}';field text;state_name text;revision_state text;current_match boolean;personal_only boolean;covered boolean;coverage boolean:=true;review_needed boolean;owned numeric;personal numeric;unknown_amount numeric;custody numeric;personal_funding numeric;amount numeric;magnitude numeric;size numeric;from_at numeric;to_at numeric;cursor_at numeric;matched numeric;affected numeric;claim_affected numeric;previous_at numeric;book_change numeric;gap_to numeric;through_on date;from_on date;external_on date;book_on date;timing_count integer:=0;ignored_future integer:=0;auxiliary integer:=0;
BEGIN
 IF source->>'purpose' IS DISTINCT FROM 'owner.custody.interval.inventory' OR source->'schemaVersion' IS DISTINCT FROM '5'::jsonb OR source->'sourceInventoryRead' IS DISTINCT FROM 'true'::jsonb OR source->'sourceCompletenessVerified' IS DISTINCT FROM 'false'::jsonb OR source->'externalCoverageVerified' IS DISTINCT FROM 'false'::jsonb OR source->'closeAuthorized' IS DISTINCT FROM 'false'::jsonb OR source->>'sourceInventorySha256' IS DISTINCT FROM encode(sha256(convert_to((source-'sourceInventorySha256')::text,'UTF8')),'hex') OR NOT crest_private.period_close_custody_object_v168(decisions,ARRAY['sourceInventorySha256','aliasSequence','attestation','timing','exceptions']) OR decisions->'sourceInventorySha256' IS DISTINCT FROM source->'sourceInventorySha256' OR decisions->'aliasSequence' IS DISTINCT FROM source->'aliasSequence' OR jsonb_typeof(decisions->'timing') IS DISTINCT FROM 'array' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_GRAPH_SOURCE_REQUIRED';END IF;
 from_on:=(source->>'fromExclusiveOn')::date;through_on:=(source->>'throughOn')::date;
 IF from_on>through_on OR from_on=through_on AND initial_boundary IS NULL THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_GRAPH_BOUNDARY_REQUIRED';END IF;
 FOREACH field IN ARRAY ARRAY['start','end'] LOOP
  boundary:=source#>ARRAY['boundaries',field];
  IF boundary->>'on' IS DISTINCT FROM(CASE WHEN field='start' THEN source->>'fromExclusiveOn' ELSE source->>'throughOn' END) OR boundary->'currentRangeHistoryVerified' IS DISTINCT FROM 'true'::jsonb OR boundary->'bookCents' IS DISTINCT FROM source->(field||'BookCents') OR boundary->'lotsAndControlTie' IS DISTINCT FROM to_jsonb((boundary->>'bookCents')::numeric>=0 AND boundary->'bookCents'=boundary->'remainingLotCents' AND boundary->'bookCents'=boundary->'controlBalanceCents') THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_GRAPH_BOUNDARY_REQUIRED';END IF;
 END LOOP;
 aliases:=crest_private.period_close_custody_aliases_v168(source);decomposition:=crest_private.period_close_custody_components_v168(source,aliases->'canonicalEnvelopes');components:=decomposition->'components';
 SELECT coalesce(array_agg(x#>>'{}'),'{}') INTO unresolved FROM jsonb_array_elements(aliases->'unresolvedAliasEnvelopeIds')x;
 IF cardinality(unresolved)>0 THEN coverage:=false;END IF;
 FOR envelope IN SELECT x FROM jsonb_array_elements(aliases->'canonicalEnvelopes')x LOOP
  snapshot:=envelope->'snapshot';content:=snapshot#>'{receipt,content}';active_match:=nullif(envelope->'activeMatch','null'::jsonb);affected:=0;
  IF(snapshot#>'{reference,envelopeId}',snapshot#>'{receipt,envelopeId}',snapshot#>'{receipt,businessId}',snapshot#>'{receipt,channelId}') IS DISTINCT FROM(envelope->'envelopeId',envelope->'envelopeId',source->'businessId',source->'channelId') OR jsonb_typeof(content->'allocations') IS DISTINCT FROM 'array' OR jsonb_typeof(envelope->'claims') IS DISTINCT FROM 'array' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_GRAPH_MATCH_REQUIRED';END IF;
  IF active_match IS NOT NULL AND((active_match->'businessId',active_match->'envelopeId',active_match#>'{body,envelopeId}',active_match#>'{body,revisionId}') IS DISTINCT FROM(source->'businessId',envelope->'envelopeId',envelope->'envelopeId',active_match->'revisionId') OR(active_match->>'sequence')::numeric>(source->>'matchingSequence')::numeric OR(active_match#>>'{body,expectedFinanceSequence}')::numeric>(source->>'financeSequence')::numeric OR jsonb_array_length(envelope->'claims')<>jsonb_array_length(active_match#>'{body,slices}')) OR active_match IS NULL AND jsonb_array_length(envelope->'claims')<>0 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_GRAPH_MATCH_REQUIRED';END IF;
  FOR claim IN SELECT x||jsonb_build_object('_ordinal',n) FROM jsonb_array_elements(envelope->'claims') WITH ORDINALITY t(x,n) LOOP
   slice_row:=active_match#>ARRAY['body','slices',((claim->>'_ordinal')::integer-1)::text];
   IF(claim->'componentKind',claim->'componentId',claim->'componentOffsetCents',claim->'cents') IS DISTINCT FROM(slice_row->'componentKind',slice_row->'componentId',slice_row->'componentOffsetCents',slice_row->'cents') OR jsonb_typeof(claim->'affectedRanges') IS DISTINCT FROM 'array' THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_GRAPH_CORRECTION_REQUIRED';END IF;
   claim_affected:=0;previous_at:=(slice_row->>'componentOffsetCents')::numeric;
   FOR part IN SELECT x FROM jsonb_array_elements(claim->'affectedRanges')x LOOP
    from_at:=(part->>'offsetCents')::numeric;size:=(part->>'cents')::numeric;
    IF slice_row->>'componentKind'<>'custody_movement' OR size<=0 OR from_at<previous_at OR from_at+size>(slice_row->>'componentOffsetCents')::numeric+(slice_row->>'cents')::numeric THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_GRAPH_CORRECTION_REQUIRED';END IF;previous_at:=from_at+size;claim_affected:=claim_affected+size;
   END LOOP;
   IF claim->>'affectedCents' IS DISTINCT FROM claim_affected::text THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_GRAPH_CORRECTION_REQUIRED';END IF;affected:=affected+claim_affected;
  END LOOP;
  revision_state:=CASE WHEN active_match IS NULL THEN 'unmatched' WHEN active_match->'revisionId'=snapshot#>'{reference,revisionId}' THEN 'active' ELSE 'stale' END;
  state_name:=CASE WHEN active_match IS NULL THEN 'unmatched' WHEN affected>0 THEN 'source_changed' ELSE revision_state END;
  IF envelope->>'affectedCents' IS DISTINCT FROM affected::text OR envelope->'correctionAffectedMatch' IS DISTINCT FROM to_jsonb(affected>0) OR envelope->>'revisionMatchState' IS DISTINCT FROM revision_state OR envelope->>'matchingState' IS DISTINCT FROM state_name OR snapshot->'unknownAllocationCount' IS DISTINCT FROM(SELECT to_jsonb(count(*)::integer) FROM jsonb_array_elements(content->'allocations')a WHERE a->>'scope'='unknown') THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_GRAPH_MATCH_REQUIRED';END IF;
  review_needed:=coalesce(state_name<>'active' OR content->>'providerStatus'<>'confirmed' OR snapshot->'unknownAllocationCount'<>'0'::jsonb OR aliases->'invalidatedEnvelopeIds'? (envelope->>'envelopeId'),true);
  current_match:=NOT review_needed AND active_match IS NOT NULL;
  personal_only:=active_match IS NULL AND content->>'providerStatus'='confirmed' AND jsonb_array_length(content->'allocations')>0 AND NOT EXISTS(SELECT FROM jsonb_array_elements(content->'allocations')a WHERE a->>'scope' IS DISTINCT FROM 'personal');
  covered:=current_match;owned:=0;personal:=0;unknown_amount:=0;custody:=0;personal_funding:=0;
  IF review_needed AND NOT personal_only THEN unresolved:=array_append(unresolved,envelope->>'envelopeId');END IF;
  FOR allocation IN SELECT x FROM jsonb_array_elements(content->'allocations')x LOOP
   amount:=(allocation->>'signedCents')::numeric;magnitude:=abs(amount);cursor_at:=0;matched:=0;
   IF allocation->>'scope'='business' THEN owned:=owned+amount;ELSIF allocation->>'scope'='personal' THEN personal:=personal+amount;ELSIF allocation->>'scope'='unknown' THEN unknown_amount:=unknown_amount+amount;covered:=false;ELSE RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_GRAPH_ALLOCATION_REQUIRED';END IF;
   IF current_match THEN
    FOR slice_row IN SELECT x FROM jsonb_array_elements(active_match#>'{body,slices}')x WHERE x->'allocationId'=allocation->'id' ORDER BY(x->>'allocationOffsetCents')::numeric LOOP
     from_at:=(slice_row->>'allocationOffsetCents')::numeric;size:=(slice_row->>'cents')::numeric;to_at:=from_at+size;
     IF allocation->>'scope'<>'business' OR size<=0 OR from_at<cursor_at OR to_at>magnitude THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_GRAPH_ALLOCATION_REQUIRED';END IF;
     IF from_at>cursor_at THEN covered:=false;END IF;cursor_at:=to_at;matched:=matched+size;
     IF slice_row->>'componentKind'='personal_funding' THEN
      SELECT x INTO funding FROM jsonb_array_elements(source->'fundingBridge')x WHERE x->'id'=slice_row->'componentId';
      IF funding IS NULL OR amount>=0 OR(slice_row->>'componentOffsetCents')::numeric<0 OR(slice_row->>'componentOffsetCents')::numeric+size>(funding->>'personalCents')::numeric THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_GRAPH_FUNDING_REQUIRED';END IF;
      personal_ranges:=personal_ranges||jsonb_build_array(jsonb_build_object('id',funding->'id','from',(slice_row->>'componentOffsetCents')::numeric,'through',(slice_row->>'componentOffsetCents')::numeric+size));auxiliary:=auxiliary+1;personal_funding:=personal_funding+sign(amount)*size;
     ELSE
      SELECT x INTO component FROM jsonb_array_elements(components)x WHERE x->'kind'=slice_row->'componentKind' AND x->'id'=slice_row->'componentId';
      IF component IS NULL OR component->>'flow'<>'external' OR(component->>'signedCents')::numeric*amount<=0 OR(slice_row->>'componentOffsetCents')::numeric<0 OR(slice_row->>'componentOffsetCents')::numeric+size>abs((component->>'signedCents')::numeric) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_GRAPH_COMPONENT_REQUIRED';END IF;
      external_on:=(content->>'externalOn')::date;book_on:=(component->>'effectiveOn')::date;
      clears:=clears||jsonb_build_array(jsonb_build_object('kind',component->'kind','id',component->'id','part',jsonb_build_object('offsetCents',slice_row->'componentOffsetCents','cents',slice_row->'cents','external',jsonb_build_object('envelopeId',envelope->'envelopeId','revisionId',snapshot#>'{reference,revisionId}','allocationId',allocation->'id','allocationOffsetCents',slice_row->'allocationOffsetCents','externalOn',content->'externalOn','providerStatus','confirmed'),'expectedClearOn',CASE WHEN(book_on<=through_on)=(external_on<=through_on) THEN NULL ELSE greatest(book_on,external_on) END,'evidence',allocation->'evidence')));custody:=custody+sign(amount)*size;
     END IF;
    END LOOP;
   END IF;
   IF allocation->>'scope'='business' AND matched<>magnitude THEN covered:=false;END IF;
  END LOOP;
  IF current_match AND(EXISTS(SELECT FROM jsonb_array_elements(active_match#>'{body,slices}')s WHERE NOT EXISTS(SELECT FROM jsonb_array_elements(content->'allocations')a WHERE a->'id'=s->'allocationId')) OR(active_match#>>'{totals,businessCents}',active_match#>>'{totals,custodyExternalCents}',active_match#>>'{totals,personalFundingExternalCents}',active_match#>>'{totals,excludedPersonalCents}') IS DISTINCT FROM(owned::text,custody::text,personal_funding::text,personal::text) OR unknown_amount<>0) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_GRAPH_TOTALS_REQUIRED';END IF;
  IF NOT(covered OR personal_only) THEN coverage:=false;unresolved:=array_append(unresolved,envelope->>'envelopeId');END IF;
 END LOOP;
 IF EXISTS(SELECT FROM(SELECT x,lag((x->>'through')::numeric) OVER(PARTITION BY x->>'id' ORDER BY(x->>'from')::numeric) AS previous FROM jsonb_array_elements(personal_ranges)x)q WHERE(q.x->>'from')::numeric<q.previous) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_GRAPH_FUNDING_REQUIRED';END IF;
 FOR component IN SELECT x FROM jsonb_array_elements(components)x LOOP
  book_on:=(component->>'effectiveOn')::date;magnitude:=abs((component->>'signedCents')::numeric);settlements:='[]';cursor_at:=0;
  IF component->>'flow'='noncash' THEN IF book_on<=through_on THEN graph:=graph||jsonb_build_array(component);ELSE ignored_future:=ignored_future+1;END IF;CONTINUE;END IF;
  IF book_on>through_on AND NOT EXISTS(SELECT FROM jsonb_array_elements(clears)x WHERE x->'kind'=component->'kind' AND x->'id'=component->'id' AND(x#>>'{part,external,externalOn}')::date<=through_on) THEN ignored_future:=ignored_future+1;CONTINUE;END IF;
  -- A sentinel at magnitude emits the last gap with the same rules as earlier gaps.
  FOR row_data IN SELECT x FROM(SELECT x->'part' AS x FROM jsonb_array_elements(clears)x WHERE x->'kind'=component->'kind' AND x->'id'=component->'id' UNION ALL SELECT jsonb_build_object('offsetCents',magnitude::text,'_sentinel',true))q ORDER BY(q.x->>'offsetCents')::numeric LOOP
   from_at:=(row_data->>'offsetCents')::numeric;
   IF from_at<cursor_at OR from_at>magnitude THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_GRAPH_COMPONENT_RANGE_REQUIRED';END IF;
   IF from_at>cursor_at THEN
    size:=from_at-cursor_at;part:=jsonb_build_object('offsetCents',cursor_at::text,'cents',size::text,'external',NULL,'expectedClearOn',NULL,'evidence',component->'evidence');
    IF book_on<=through_on THEN
     SELECT x INTO decision FROM jsonb_array_elements(decisions->'timing')x WHERE x->>'movementId'=component->>'id' AND x->>'offsetCents'=cursor_at::text AND x->>'cents'=size::text;
     IF decision IS NULL OR NOT crest_private.period_close_custody_object_v168(decision,ARRAY['movementId','offsetCents','cents','expectedClearOn','evidence']) OR crest_private.period_close_custody_evidence_v168(decision->'evidence') IS DISTINCT FROM true OR(decision->>'expectedClearOn')::date<=through_on OR decision->'expectedClearOn' IS NULL OR decision->'expectedClearOn'='null'::jsonb OR(component->>'id')||':'||cursor_at::text=ANY(seen_timing) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_GRAPH_TIMING_REQUIRED';END IF;
     seen_timing:=array_append(seen_timing,(component->>'id')||':'||cursor_at::text);timing_count:=timing_count+1;part:=part||jsonb_build_object('expectedClearOn',decision->'expectedClearOn','evidence',decision->'evidence');gaps:=gaps||jsonb_build_array(jsonb_build_object('movementId',component->'id','offsetCents',cursor_at::text,'cents',size::text));
    END IF;
    settlements:=settlements||jsonb_build_array(part);cursor_at:=from_at;
   END IF;
   IF row_data->'_sentinel'='true'::jsonb THEN CONTINUE;END IF;
   size:=(row_data->>'cents')::numeric;IF size<=0 OR from_at+size>magnitude THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_GRAPH_COMPONENT_RANGE_REQUIRED';END IF;
   settlements:=settlements||jsonb_build_array(row_data);cursor_at:=from_at+size;
  END LOOP;
  graph:=graph||jsonb_build_array(component||jsonb_build_object('settlements',settlements));
 END LOOP;
 IF timing_count<>jsonb_array_length(decisions->'timing') THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_GRAPH_TIMING_REQUIRED';END IF;
 SELECT coalesce(sum((x->>'signedCents')::numeric),0) INTO book_change FROM jsonb_array_elements(graph)x WHERE(x->>'effectiveOn')::date>from_on AND(x->>'effectiveOn')::date<=through_on;
 IF book_change<>(source#>>'{boundaries,end,bookCents}')::numeric-(source#>>'{boundaries,start,bookCents}')::numeric THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CUSTODY_GRAPH_BOOK_CHANGE_REQUIRED';END IF;
 math_input:=jsonb_build_object('schemaVersion',1,'businessId',source->'businessId','ownerId',source->'ownerId','channelId',source->'channelId','accountId',source->'accountId','fromExclusiveOn',source->'fromExclusiveOn','throughOn',source->'throughOn','financeSequence',source->'financeSequence','evidenceSequence',source->'evidenceSequence','matchingSequence',source->'matchingSequence','sourceInventorySha256',source->'sourceInventorySha256','opening',jsonb_build_object('kind','approved_opening','id',source#>'{openingBasis,id}','sourceSha256',source#>'{openingBasis,sourceSha256}'),'start',(source#>'{boundaries,start}')-ARRAY['on','lotCount','rangeCount','lotSourceSha256','journalSourceSha256','lotsAndControlTie','currentRangeHistoryVerified'],'end',(source#>'{boundaries,end}')-ARRAY['on','lotCount','rangeCount','lotSourceSha256','journalSourceSha256','lotsAndControlTie','currentRangeHistoryVerified'],'attestation',decisions->'attestation','movements',graph,'exceptions',decisions->'exceptions');
 ordinary:=crest_private.period_close_custody_math_v168(math_input,false,initial_boundary IS NOT NULL);calculation:=ordinary;
 IF initial_boundary IS NOT NULL THEN
  math_input:=jsonb_set(math_input,'{start}',initial_boundary-ARRAY['on','lotCount','rangeCount','lotSourceSha256','journalSourceSha256','lotsAndControlTie','currentRangeHistoryVerified']);calculation:=crest_private.period_close_custody_math_v168(math_input,true,false);
 END IF;
 SELECT coalesce(array_agg(DISTINCT x ORDER BY x),'{}') INTO unresolved FROM unnest(unresolved)x;
 RETURN calculation||jsonb_build_object('movements',(SELECT coalesce(jsonb_agg(x ORDER BY x->>'id'),'[]'::jsonb) FROM jsonb_array_elements(graph)x),'unresolvedEnvelopeIds',to_jsonb(unresolved),'currentMatchingReviewed',cardinality(unresolved)=0,'documentedAllocationCoverageVerified',coverage,'decisionCalculationVerified',calculation->'suppliedArithmeticVerified'='true'::jsonb AND cardinality(unresolved)=0 AND coverage,'timingEvidenceRequired',gaps,'openingMovementCount',decomposition->'openingMovementCount','ignoredFutureComponentCount',ignored_future,'auxiliaryPersonalFundingClaims',auxiliary,'ordinarySourceWindowControls',ordinary->'controls','sourceCompletenessVerified',false,'externalCoverageVerified',false,'closeAuthorized',false);
END $graph$;
REVOKE ALL ON FUNCTION crest_private.period_close_custody_graph_v168(jsonb,jsonb,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.period_close_custody_graph_v168(jsonb,jsonb,jsonb) TO crest_finance_account_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
