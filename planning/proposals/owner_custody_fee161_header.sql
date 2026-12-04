-- Unregistered161 construction on exact registered160. No runtime grants.
-- ACCOUNTING26.3: a real fee funded wholly from selected business custody.
-- Personal funding, source/profile adoption and owner activation remain separate.
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
DO $typed$ DECLARE expression text;other_ids text;BEGIN
 SELECT pg_get_expr(conbin,conrelid) INTO STRICT expression FROM pg_constraint WHERE conrelid='crest.journal_lines'::regclass AND conname='finance_journal_line_typed_source';
 IF strpos(expression,'money_account_fee_money')=0 OR strpos(expression,'custody_movement_id')=0 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_CUSTODY_FEE_TYPED_BASELINE_REQUIRED';END IF;
 SELECT string_agg(quote_ident(attname),',' ORDER BY attname) INTO other_ids FROM pg_attribute WHERE attrelid='crest.journal_lines'::regclass AND attnum>0 AND NOT attisdropped AND attname LIKE '%_id' AND attname NOT IN('business_id','entry_id','account_id','money_account_fee_id','custody_movement_id');
 ALTER TABLE crest.journal_lines DROP CONSTRAINT finance_journal_line_typed_source;
 EXECUTE format('ALTER TABLE crest.journal_lines ADD CONSTRAINT finance_journal_line_typed_source CHECK(((%s) OR(purpose=''money_account_fee_custody'' AND money_account_fee_id IS NOT NULL AND custody_movement_id IS NOT NULL AND debit_cents=0 AND credit_cents>0 AND num_nonnulls(%s)=0)) IS TRUE)',expression,other_ids);
END $typed$;
DO $policies$ DECLARE relation text;BEGIN
 FOREACH relation IN ARRAY ARRAY['money_account_fees','fee_components','external_money_evidence','financial_events','atomic_finance_groups','journal_entries','journal_lines','owner_custody_movements','owner_custody_consumptions'] LOOP
  EXECUTE format('CREATE POLICY owner_custody_fee_append ON crest.%I FOR INSERT TO crest_finance_account_owner WITH CHECK(business_id=nullif(current_setting(''crest.business_id'',true),'''')::uuid AND EXISTS(SELECT FROM crest_private.operations o WHERE o.business_id=nullif(current_setting(''crest.business_id'',true),'''')::uuid AND o.operation_id=nullif(current_setting(''crest.operation_id'',true),'''')::uuid AND o.actor_id=nullif(current_setting(''crest.actor_id'',true),'''')::uuid AND o.command_type=''finance.owner.custody_fee.record'' AND o.schema_version=1 AND o.state=''pending''))',relation);
 END LOOP;
END $policies$;
CREATE POLICY owner_custody_fee_operation_read ON crest_private.operations FOR SELECT TO crest_finance_account_owner USING(command_type='finance.owner.custody_fee.record' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
CREATE POLICY owner_custody_fee_operation_claim ON crest_private.operations FOR INSERT TO crest_finance_account_owner WITH CHECK(command_type='finance.owner.custody_fee.record' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND created_by=actor_id AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND state='pending' AND schema_version=1 AND origin='manual' AND import_row_id IS NULL);
CREATE POLICY owner_custody_fee_operation_finish ON crest_private.operations FOR UPDATE TO crest_finance_account_owner USING(command_type='finance.owner.custody_fee.record' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND state='pending') WITH CHECK(command_type='finance.owner.custody_fee.record' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND state='committed' AND schema_version=1 AND result_schema_version=2);
CREATE POLICY owner_custody_fee_operation_integrity ON crest_private.operations FOR SELECT TO crest_finance_integrity_owner USING(command_type='finance.owner.custody_fee.record');
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.owner_custody_fee_slices(selected jsonb) RETURNS jsonb
LANGUAGE plpgsql IMMUTABLE SET search_path=pg_catalog,pg_temp AS $slices$
DECLARE part jsonb;result jsonb;BEGIN
 IF jsonb_typeof(selected) IS DISTINCT FROM 'array' OR jsonb_array_length(selected) NOT BETWEEN 1 AND 256 OR octet_length(selected::text)>65536 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_CUSTODY_FEE_SLICES_REQUIRED';END IF;
 FOR part IN SELECT value FROM jsonb_array_elements(selected) LOOP
  IF jsonb_typeof(part) IS DISTINCT FROM 'object' OR NOT part?&ARRAY['lotId','offsetCents','cents'] OR part-ARRAY['lotId','offsetCents','cents']<>'{}'::jsonb
   OR jsonb_typeof(part->'lotId') IS DISTINCT FROM 'string' OR part->>'lotId'!~'^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
   OR jsonb_typeof(part->'offsetCents') IS DISTINCT FROM 'string' OR part->>'offsetCents'!~'^(0|[1-9][0-9]{0,18})$'
   OR jsonb_typeof(part->'cents') IS DISTINCT FROM 'string' OR part->>'cents'!~'^[1-9][0-9]{0,18}$'
  THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_CUSTODY_FEE_SLICES_REQUIRED';END IF;
  IF(part->>'offsetCents')::numeric+(part->>'cents')::numeric>9223372036854775807 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_CUSTODY_FEE_SLICES_REQUIRED';END IF;
 END LOOP;
 IF(SELECT sum((value->>'cents')::numeric) FROM jsonb_array_elements(selected))>9223372036854775807 OR EXISTS(
  SELECT FROM jsonb_array_elements(selected) WITH ORDINALITY a(part,n) CROSS JOIN jsonb_array_elements(selected) WITH ORDINALITY b(part,n)
  WHERE a.n<b.n AND a.part->>'lotId'=b.part->>'lotId' AND numrange((a.part->>'offsetCents')::numeric,(a.part->>'offsetCents')::numeric+(a.part->>'cents')::numeric,'[)')&&numrange((b.part->>'offsetCents')::numeric,(b.part->>'offsetCents')::numeric+(b.part->>'cents')::numeric,'[)'))
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_CUSTODY_FEE_SLICES_REQUIRED';END IF;
 SELECT jsonb_agg(value ORDER BY(value->>'lotId')::uuid,(value->>'offsetCents')::numeric) INTO result FROM jsonb_array_elements(selected);RETURN result;
END $slices$;
REVOKE ALL ON FUNCTION crest_private.owner_custody_fee_slices(jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.owner_custody_fee_slices(jsonb) TO crest_finance_account_owner;
CREATE FUNCTION crest_private.owner_custody_fee_ids_retired(business uuid,fee uuid,component uuid,ignored_operation uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $retired$
 SELECT EXISTS(SELECT FROM crest_private.operations o WHERE o.business_id=business AND o.operation_id IS DISTINCT FROM ignored_operation AND o.command_type='finance.owner.custody_fee.retire' AND o.state='committed' AND(o.result->>'feeId'=fee::text OR o.result->>'componentId'=component::text))
$retired$;
REVOKE ALL ON FUNCTION crest_private.owner_custody_fee_ids_retired(uuid,uuid,uuid,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.owner_custody_fee_ids_retired(uuid,uuid,uuid,uuid) TO crest_finance_account_owner;
CREATE FUNCTION crest_private.owner_custody_fee_body(fee crest.money_account_fees) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $body$
 SELECT crest_private.money_account_fee_body(fee)||jsonb_build_object('selectedSlices',coalesce(jsonb_agg(jsonb_build_object('lotId',s.lot_id,'offsetCents',s.offset_cents::text,'cents',s.cents::text) ORDER BY s.lot_id,s.offset_cents),'[]'::jsonb))
 FROM crest.financial_events e JOIN crest.owner_custody_movements m ON(m.business_id,m.event_id)=(e.business_id,e.id) JOIN crest.owner_custody_consumptions s ON(s.business_id,s.movement_id)=(m.business_id,m.id)
 WHERE(e.business_id,e.money_account_fee_id)=(fee.business_id,fee.id)
$body$;
CREATE FUNCTION crest_private.owner_custody_fee_receipt(fee crest.money_account_fees) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $receipt$
 SELECT crest_private.money_account_fee_receipt(fee)||jsonb_build_object('schemaVersion',2,'custody',jsonb_build_object('movementId',m.id,'cents',m.cents::text,'selectedSlices',crest_private.owner_custody_fee_body(fee)->'selectedSlices'))
 FROM crest.financial_events e JOIN crest.owner_custody_movements m ON(m.business_id,m.event_id)=(e.business_id,e.id) WHERE(e.business_id,e.money_account_fee_id)=(fee.business_id,fee.id)
$receipt$;
REVOKE ALL ON FUNCTION crest_private.owner_custody_fee_body(crest.money_account_fees),crest_private.owner_custody_fee_receipt(crest.money_account_fees) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.owner_custody_fee_receipt(crest.money_account_fees) TO crest_finance_account_owner;
