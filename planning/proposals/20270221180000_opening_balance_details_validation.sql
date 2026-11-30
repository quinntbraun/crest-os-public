-- HELD per-kind evidence validation. No writer grants, authority or source adoption.
SET LOCAL ROLE crest_schema_owner;

CREATE FUNCTION crest_private.opening_balance_detail_value(value jsonb,rule text)
RETURNS boolean LANGUAGE plpgsql IMMUTABLE SET search_path=pg_catalog,pg_temp SET datestyle='ISO, YMD' AS $value$
DECLARE text_value text:=value#>>'{}'; stamp date;
BEGIN
 IF rule='document' THEN RETURN crest_private.opening_worksheet_document(value); END IF;
 IF jsonb_typeof(value) IS DISTINCT FROM 'string' THEN RETURN false; END IF;
 CASE rule
 WHEN 'label' THEN RETURN crest_private.opening_worksheet_note(value) AND length(text_value)<=200;
 WHEN 'note' THEN RETURN crest_private.opening_worksheet_note(value);
 WHEN 'uuid' THEN RETURN text_value~'^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$';
 WHEN 'version' THEN RETURN text_value~'^[1-9][0-9]{0,18}$' AND text_value::numeric<=9223372036854775807;
 WHEN 'cents' THEN RETURN text_value~'^(0|[1-9][0-9]{0,18})$' AND text_value::numeric<=9223372036854775807;
 WHEN 'signed' THEN RETURN text_value~'^(0|-?[1-9][0-9]{0,18})$' AND abs(text_value::numeric)<=9223372036854775807;
 WHEN 'date','instant' THEN
  IF rule='date' AND text_value!~'^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
   OR rule='instant' AND text_value!~'^[0-9]{4}-[0-9]{2}-[0-9]{2}T([01][0-9]|2[0-3]):[0-5][0-9]:[0-5][0-9]\.[0-9]{6}Z$'
  THEN RETURN false; END IF;
  stamp:=left(text_value,10)::date;
  RETURN stamp BETWEEN DATE '0001-01-01' AND DATE '9999-12-31' AND to_char(stamp,'YYYY-MM-DD')=left(text_value,10);
 ELSE RETURN false;
 END CASE;
EXCEPTION WHEN invalid_text_representation OR numeric_value_out_of_range OR invalid_datetime_format OR datetime_field_overflow THEN RETURN false;
END $value$;

CREATE FUNCTION crest_private.validate_opening_balance_details(evidence jsonb)
RETURNS void LANGUAGE plpgsql IMMUTABLE SET search_path=pg_catalog,pg_temp AS $validate$
DECLARE item jsonb; detail jsonb; review jsonb; fee jsonb; kind text; field text; rule text;
 keys text[]; pair text[]; amount numeric; fees numeric; refs text[]; item_ids text[]:='{}';
 kinds text[]:=ARRAY['wallet','cash','checks','transfer_transit','owner_custody','tax_liability','debt','due_owner','equipment_cost','accumulated_depreciation','prepaid','other_asset','other_liability'];
 reviewed text[]:='{}'; warnings jsonb:='[]'; unresolved jsonb:='[]'; totals jsonb;
 outer_keys text[]:=ARRAY['schemaVersion','profile','cutoverOn','cutoverAt','currency','state','reason','items','reviews','totals','warnings','unresolvedKinds','posted','postingAuthorized','fullSourceClosureVerified','completeOpening'];
BEGIN
 IF (jsonb_typeof(evidence)='object' AND evidence?&outer_keys AND evidence-outer_keys='{}'
  AND evidence->'schemaVersion'='1' AND evidence->>'profile'='crest.opening-balance-details-candidate.v1'
  AND evidence->>'currency'='USD' AND evidence->>'state'='evidence_prepared'
  AND evidence->'posted'='false' AND evidence->'postingAuthorized'='false'
  AND evidence->'fullSourceClosureVerified'='false' AND evidence->'completeOpening'='false'
  AND crest_private.opening_balance_detail_value(evidence->'cutoverOn','date')
  AND crest_private.opening_balance_detail_value(evidence->'cutoverAt','instant')
  AND crest_private.opening_balance_detail_value(evidence->'reason','note')
  AND jsonb_typeof(evidence->'items')='array' AND jsonb_typeof(evidence->'reviews')='array'
  AND octet_length(evidence::text)<=4194304) IS NOT TRUE THEN
  RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OPENING_BALANCE_DETAILS_REVIEW_REQUIRED';
 END IF;
 IF jsonb_array_length(evidence->'items')>1000 OR jsonb_array_length(evidence->'reviews')<>13 THEN
  RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OPENING_BALANCE_DETAILS_REVIEW_REQUIRED';
 END IF;
 FOR item IN SELECT value FROM jsonb_array_elements(evidence->'items') LOOP
  kind:=item->>'kind'; detail:=item->'detail';
  keys:=ARRAY['itemId','kind','sourceNamespace','externalId','accountId','accountVersion','amountCents','evidence','detail'];
  IF (jsonb_typeof(item)='object' AND item?&keys AND item-keys='{}' AND kind=ANY(kinds)
   AND crest_private.opening_balance_detail_value(item->'itemId','uuid') AND NOT(item->>'itemId'=ANY(item_ids))
   AND jsonb_typeof(item->'sourceNamespace')='string' AND item->>'sourceNamespace'~'^[a-z][a-z0-9_.-]{0,99}$'
   AND crest_private.opening_balance_detail_value(item->'externalId','label')
   AND crest_private.opening_balance_detail_value(item->'accountId','uuid')
   AND crest_private.opening_balance_detail_value(item->'accountVersion','version')
   AND crest_private.opening_balance_detail_value(item->'amountCents',CASE WHEN kind='wallet' THEN 'signed' ELSE 'cents' END)
   AND crest_private.opening_balance_detail_value(item->'evidence','document') AND jsonb_typeof(detail)='object') IS NOT TRUE THEN
   RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OPENING_BALANCE_DETAILS_REVIEW_REQUIRED';
  END IF;
  item_ids:=array_append(item_ids,item->>'itemId'); amount:=(item->>'amountCents')::numeric;
  IF amount=0 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OPENING_BALANCE_DETAILS_REVIEW_REQUIRED'; END IF;
  keys:=CASE kind
   WHEN 'wallet' THEN ARRAY['channelId:uuid','channelVersion:version','scope:dedicated_business']
   WHEN 'cash' THEN ARRAY['location:label','countedAt:instant']
   WHEN 'checks' THEN ARRAY['payer:label','checkReference:label','receivedAt:instant','datedOn:date']
   WHEN 'transfer_transit' THEN ARRAY['originAccountId:uuid','destinationAccountId:uuid','departedAt:instant','transferReference:label','originalCents:cents','creditedBeforeCutoverCents:cents','returnedBeforeCutoverCents:cents','feesBeforeCutover:fees']
   WHEN 'owner_custody' THEN ARRAY['ownerId:uuid','channelId:uuid','channelVersion:version','scope:business_only','basisEvidence:document']
   WHEN 'tax_liability' THEN ARRAY['profileId:nullable_uuid','profileVersion:nullable_version','jurisdiction:label','periodFrom:date','periodThrough:date','classificationEvidence:nullable_document']
   WHEN 'debt' THEN ARRAY['lender:label','agreementReference:label','principalEvidence:document']
   WHEN 'due_owner' THEN ARRAY['ownerId:uuid','obligationReference:label','basisEvidence:document']
   WHEN 'equipment_cost' THEN ARRAY['assetId:uuid','description:label','acquiredOn:date','historicalCostEvidence:document','classificationEvidence:nullable_document']
   WHEN 'accumulated_depreciation' THEN ARRAY['assetId:uuid','costItemId:uuid','calculationEvidence:document']
   WHEN 'prepaid' THEN ARRAY['purpose:note','paidOn:date','benefitFrom:date','benefitThrough:date','originalCents:cents','remainingBasisEvidence:document']
   ELSE ARRAY['description:note','basisEvidence:document'] END;
  IF (SELECT count(*) FROM jsonb_object_keys(detail))<>cardinality(keys) THEN
   RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OPENING_BALANCE_DETAILS_REVIEW_REQUIRED';
  END IF;
  FOREACH field IN ARRAY keys LOOP
   pair:=string_to_array(field,':'); field:=pair[1]; rule:=pair[2];
   IF (detail?field AND CASE
    WHEN rule IN('dedicated_business','business_only') THEN detail->field=to_jsonb(rule)
    WHEN rule='fees' THEN jsonb_typeof(detail->field)='array'
    WHEN rule LIKE 'nullable_%' THEN detail->field='null' OR crest_private.opening_balance_detail_value(detail->field,substr(rule,10))
    ELSE crest_private.opening_balance_detail_value(detail->field,rule) END) IS NOT TRUE THEN
    RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OPENING_BALANCE_DETAILS_REVIEW_REQUIRED';
   END IF;
  END LOOP;
  IF (CASE kind
   WHEN 'cash' THEN detail->>'countedAt'<=evidence->>'cutoverAt'
   WHEN 'checks' THEN detail->>'receivedAt'<evidence->>'cutoverAt'
   WHEN 'transfer_transit' THEN detail->>'departedAt'<evidence->>'cutoverAt' AND detail->>'originAccountId'<>detail->>'destinationAccountId'
   WHEN 'tax_liability' THEN detail->>'periodFrom'<=detail->>'periodThrough' AND detail->>'periodFrom'<=evidence->>'cutoverOn' AND (detail->'profileId'='null')=(detail->'profileVersion'='null')
   WHEN 'equipment_cost' THEN detail->>'acquiredOn'<evidence->>'cutoverOn'
   WHEN 'prepaid' THEN detail->>'paidOn'<evidence->>'cutoverOn' AND detail->>'benefitFrom'<=detail->>'benefitThrough' AND (detail->>'originalCents')::numeric>=amount
   ELSE true END) IS NOT TRUE THEN
   RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OPENING_BALANCE_DETAILS_REVIEW_REQUIRED';
  END IF;
  IF kind='transfer_transit' THEN
   fees:=0; refs:='{}';
   IF jsonb_array_length(detail->'feesBeforeCutover')>100 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OPENING_BALANCE_DETAILS_REVIEW_REQUIRED'; END IF;
   FOR fee IN SELECT value FROM jsonb_array_elements(detail->'feesBeforeCutover') LOOP
    keys:=ARRAY['reference','occurredAt','amountCents','evidence'];
    IF (jsonb_typeof(fee)='object' AND fee?&keys AND fee-keys='{}'
     AND crest_private.opening_balance_detail_value(fee->'reference','label') AND NOT(fee->>'reference'=ANY(refs))
     AND crest_private.opening_balance_detail_value(fee->'occurredAt','instant')
     AND fee->>'occurredAt'>=detail->>'departedAt' AND fee->>'occurredAt'<evidence->>'cutoverAt'
     AND crest_private.opening_balance_detail_value(fee->'amountCents','version')
     AND crest_private.opening_balance_detail_value(fee->'evidence','document')) IS NOT TRUE THEN
     RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OPENING_BALANCE_DETAILS_REVIEW_REQUIRED';
    END IF;
    fees:=fees+(fee->>'amountCents')::numeric; refs:=array_append(refs,fee->>'reference');
   END LOOP;
   IF (detail->>'originalCents')::numeric=0 OR (detail->>'originalCents')::numeric-(detail->>'creditedBeforeCutoverCents')::numeric-(detail->>'returnedBeforeCutoverCents')::numeric-fees<>amount THEN
    RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OPENING_BALANCE_DETAILS_REVIEW_REQUIRED';
   END IF;
  END IF;
  rule:=CASE WHEN kind='wallet' AND amount<0 THEN 'negative_wallet'
   WHEN kind='checks' AND detail->>'datedOn'>evidence->>'cutoverOn' THEN 'postdated_check'
   WHEN kind='tax_liability' AND (detail->'profileId'='null' OR detail->'classificationEvidence'='null') THEN 'tax_classification_unresolved'
   WHEN kind='equipment_cost' AND detail->'classificationEvidence'='null' THEN 'asset_classification_unresolved'
   WHEN kind='prepaid' AND detail->>'benefitThrough'<evidence->>'cutoverOn' THEN 'expired_prepaid' END;
  IF rule IS NOT NULL THEN warnings:=warnings||jsonb_build_array(jsonb_build_object('itemId',item->>'itemId','code',rule)); END IF;
 END LOOP;
 IF EXISTS(SELECT FROM jsonb_array_elements(evidence->'items') i
   GROUP BY i->>'sourceNamespace',i->>'externalId' HAVING count(*)>1 AND NOT(count(*)=2
    AND count(*) FILTER(WHERE i->>'kind'='equipment_cost')=1 AND count(*) FILTER(WHERE i->>'kind'='accumulated_depreciation')=1))
  OR EXISTS(SELECT FROM jsonb_array_elements(evidence->'items') i WHERE i->>'kind' IN('equipment_cost','accumulated_depreciation') GROUP BY i->>'kind',i->'detail'->>'assetId' HAVING count(*)>1)
  OR EXISTS(SELECT FROM jsonb_array_elements(evidence->'items') i WHERE i->>'kind'='wallet' GROUP BY i->>'accountId' HAVING count(*)>1)
  OR EXISTS(SELECT FROM jsonb_array_elements(evidence->'items') i WHERE i->>'kind'='wallet' GROUP BY i->'detail'->>'channelId' HAVING count(*)>1)
  OR EXISTS(SELECT FROM jsonb_array_elements(evidence->'items') i WHERE i->>'kind'='owner_custody' GROUP BY i->'detail'->>'ownerId',i->'detail'->>'channelId' HAVING count(*)>1)
  OR EXISTS(SELECT FROM jsonb_array_elements(evidence->'items') dep WHERE dep->>'kind'='accumulated_depreciation'
   AND NOT EXISTS(SELECT FROM jsonb_array_elements(evidence->'items') cost WHERE cost->>'kind'='equipment_cost'
    AND cost->>'itemId'=dep->'detail'->>'costItemId' AND cost->'detail'->>'assetId'=dep->'detail'->>'assetId'
    AND cost->>'sourceNamespace'=dep->>'sourceNamespace' AND cost->>'externalId'=dep->>'externalId'
    AND cost->>'accountId'<>dep->>'accountId' AND (cost->>'amountCents')::numeric>=(dep->>'amountCents')::numeric)) THEN
  RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OPENING_BALANCE_DETAILS_REVIEW_REQUIRED';
 END IF;
 FOR review IN SELECT value FROM jsonb_array_elements(evidence->'reviews') LOOP
  kind:=review->>'kind'; keys:=ARRAY['kind','state','evidence','note'];
  IF (jsonb_typeof(review)='object' AND review?&keys AND review-keys='{}' AND kind=ANY(kinds) AND NOT(kind=ANY(reviewed))
   AND crest_private.opening_balance_detail_value(review->'note','note') AND review->>'state' IN('unknown','verified_zero','not_applicable','source_recorded')
   AND CASE WHEN review->>'state'='unknown' THEN review->'evidence'='null'
    ELSE crest_private.opening_balance_detail_value(review->'evidence','document')
     AND (review->>'state'='source_recorded')=EXISTS(SELECT FROM jsonb_array_elements(evidence->'items') i WHERE i->>'kind'=kind) END) IS NOT TRUE THEN
   RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OPENING_BALANCE_DETAILS_REVIEW_REQUIRED';
  END IF;
  reviewed:=array_append(reviewed,kind);
  IF review->>'state'='unknown' THEN unresolved:=unresolved||jsonb_build_array(kind); END IF;
 END LOOP;
 SELECT jsonb_object_agg(k,jsonb_build_object('amountCents',t.amount::text,'itemCount',t.count)) INTO totals
 FROM unnest(kinds) k CROSS JOIN LATERAL (SELECT coalesce(sum((i->>'amountCents')::numeric),0) amount,count(*) count FROM jsonb_array_elements(evidence->'items') i WHERE i->>'kind'=k) t;
 IF EXISTS(SELECT FROM jsonb_each(totals) t WHERE abs((t.value->>'amountCents')::numeric)>9223372036854775807)
  OR evidence->'totals' IS DISTINCT FROM totals OR evidence->'warnings' IS DISTINCT FROM warnings OR evidence->'unresolvedKinds' IS DISTINCT FROM unresolved THEN
  RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OPENING_BALANCE_DETAILS_REVIEW_REQUIRED';
 END IF;
END $validate$;

CREATE FUNCTION crest_private.check_opening_balance_details_validation()
RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog,pg_temp AS $trigger$
BEGIN PERFORM crest_private.validate_opening_balance_details(NEW.evidence); RETURN NEW; END $trigger$;
CREATE TRIGGER opening_balance_details_validated BEFORE INSERT ON crest.opening_balance_details_schedule_revisions
 FOR EACH ROW EXECUTE FUNCTION crest_private.check_opening_balance_details_validation();
RESET ROLE;
REVOKE ALL ON FUNCTION crest_private.opening_balance_detail_value(jsonb,text),
 crest_private.validate_opening_balance_details(jsonb),crest_private.check_opening_balance_details_validation() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.opening_balance_detail_value(jsonb,text),
 crest_private.validate_opening_balance_details(jsonb),crest_private.check_opening_balance_details_validation()
 TO crest_finance_integrity_owner,crest_finance_account_owner;
