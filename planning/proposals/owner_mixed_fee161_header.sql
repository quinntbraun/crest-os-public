-- Separate unregistered extension after the frozen custody-only161 core.
-- Normal160 export/recovery and application admission remain closed.
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
ALTER TABLE crest.owner_funding_splits ALTER COLUMN posted_expense_id DROP NOT NULL;
ALTER TABLE crest.owner_funding_splits ADD COLUMN money_account_fee_id uuid;
ALTER TABLE crest.owner_funding_splits ADD CONSTRAINT owner_funding_typed_source CHECK(num_nonnulls(posted_expense_id,money_account_fee_id)=1);
ALTER TABLE crest.owner_funding_splits ADD CONSTRAINT owner_funding_fee_fk FOREIGN KEY(business_id,money_account_fee_id) REFERENCES crest.money_account_fees(business_id,id);
ALTER TABLE crest.owner_funding_splits ADD CONSTRAINT owner_funding_fee_unique UNIQUE(business_id,money_account_fee_id);
DO $typed$ DECLARE expression text;other_ids text;BEGIN
 SELECT pg_get_expr(conbin,conrelid) INTO STRICT expression FROM pg_constraint WHERE conrelid='crest.journal_lines'::regclass AND conname='finance_journal_line_typed_source';
 IF strpos(expression,'money_account_fee_custody')=0 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_MIXED_FEE_TYPED_BASELINE_REQUIRED';END IF;
 SELECT string_agg(quote_ident(attname),',' ORDER BY attname) INTO other_ids FROM pg_attribute WHERE attrelid='crest.journal_lines'::regclass AND attnum>0 AND NOT attisdropped AND attname LIKE '%_id' AND attname NOT IN('business_id','entry_id','account_id','money_account_fee_id','fixed_mapping_id');
 ALTER TABLE crest.journal_lines DROP CONSTRAINT finance_journal_line_typed_source;
 EXECUTE format('ALTER TABLE crest.journal_lines ADD CONSTRAINT finance_journal_line_typed_source CHECK(((%s) OR(purpose=''money_account_fee_personal'' AND money_account_fee_id IS NOT NULL AND fixed_mapping_id IS NOT NULL AND debit_cents=0 AND credit_cents>0 AND num_nonnulls(%s)=0)) IS TRUE)',expression,other_ids);
END $typed$;
DO $policies$ DECLARE relation text;BEGIN
 FOREACH relation IN ARRAY ARRAY['money_account_fees','fee_components','external_money_evidence','financial_events','atomic_finance_groups','journal_entries','journal_lines','owner_custody_movements','owner_custody_consumptions','owner_funding_splits','owner_contribution_lots','owner_obligations'] LOOP
  EXECUTE format('CREATE POLICY owner_mixed_fee_append ON crest.%I FOR INSERT TO crest_finance_account_owner WITH CHECK(business_id=nullif(current_setting(''crest.business_id'',true),'''')::uuid AND EXISTS(SELECT FROM crest_private.operations o WHERE o.business_id=nullif(current_setting(''crest.business_id'',true),'''')::uuid AND o.operation_id=nullif(current_setting(''crest.operation_id'',true),'''')::uuid AND o.actor_id=nullif(current_setting(''crest.actor_id'',true),'''')::uuid AND o.command_type=''finance.owner.mixed_fee.record'' AND o.schema_version=1 AND o.state=''pending''))',relation);
 END LOOP;
END $policies$;
CREATE POLICY owner_mixed_fee_operation_read ON crest_private.operations FOR SELECT TO crest_finance_account_owner USING(command_type='finance.owner.mixed_fee.record' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
CREATE POLICY owner_mixed_fee_operation_claim ON crest_private.operations FOR INSERT TO crest_finance_account_owner WITH CHECK(command_type='finance.owner.mixed_fee.record' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND created_by=actor_id AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND state='pending' AND schema_version=1 AND origin='manual' AND import_row_id IS NULL);
CREATE POLICY owner_mixed_fee_operation_finish ON crest_private.operations FOR UPDATE TO crest_finance_account_owner USING(command_type='finance.owner.mixed_fee.record' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND state='pending') WITH CHECK(command_type='finance.owner.mixed_fee.record' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND state='committed' AND schema_version=1 AND result_schema_version=3);
CREATE POLICY owner_mixed_fee_operation_integrity ON crest_private.operations FOR SELECT TO crest_finance_integrity_owner USING(command_type='finance.owner.mixed_fee.record');
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.owner_mixed_fee_slices(selected jsonb) RETURNS jsonb LANGUAGE plpgsql IMMUTABLE SET search_path=pg_catalog,pg_temp AS $slices$
BEGIN IF selected='[]'::jsonb THEN RETURN selected;END IF;RETURN crest_private.owner_custody_fee_slices(selected);END $slices$;
CREATE FUNCTION crest_private.owner_mixed_fee_personal(funding jsonb) RETURNS jsonb LANGUAGE plpgsql IMMUTABLE SET search_path=pg_catalog,pg_temp AS $personal$
BEGIN
 IF jsonb_typeof(funding) IS DISTINCT FROM 'object' OR NOT funding?&ARRAY['kind','cents','mappingId','confirmed','evidence','reason'] OR funding-ARRAY['kind','cents','mappingId','confirmed','evidence','reason']<>'{}'::jsonb
 OR jsonb_typeof(funding->'kind') IS DISTINCT FROM 'string' OR funding->>'kind' NOT IN('contribution','reimbursement_due') OR funding->'confirmed' IS DISTINCT FROM 'true'::jsonb
 OR jsonb_typeof(funding->'cents') IS DISTINCT FROM 'string' OR funding->>'cents'!~'^[1-9][0-9]{0,18}$'
 OR jsonb_typeof(funding->'mappingId') IS DISTINCT FROM 'string' OR funding->>'mappingId'!~'^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
 OR crest_private.business_transfer_text(funding->'reason',1000) IS NOT TRUE
 OR jsonb_typeof(funding->'evidence') IS DISTINCT FROM 'object' OR NOT(funding->'evidence')?&ARRAY['reference','sha256'] OR(funding->'evidence')-ARRAY['reference','sha256']<>'{}'::jsonb
 OR crest_private.business_transfer_text(funding->'evidence'->'reference',1000) IS NOT TRUE OR jsonb_typeof(funding->'evidence'->'sha256') IS DISTINCT FROM 'string' OR funding->'evidence'->>'sha256'!~'^[a-f0-9]{64}$'
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_PERSONAL_FUNDING_REVIEW_REQUIRED';END IF;
 IF(funding->>'cents')::numeric>9223372036854775807 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_PERSONAL_FUNDING_REVIEW_REQUIRED';END IF;
 RETURN funding;
END $personal$;
CREATE FUNCTION crest_private.owner_mixed_fee_ids_retired(business uuid,fee uuid,component uuid,ignored_operation uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $retired$
 SELECT EXISTS(SELECT FROM crest_private.operations o WHERE o.business_id=business AND o.operation_id IS DISTINCT FROM ignored_operation AND o.command_type IN('finance.owner.custody_fee.retire','finance.owner.mixed_fee.retire','finance.money_account_fee.retire') AND o.state='committed' AND(o.result->>'feeId'=fee::text OR o.result->>'componentId'=component::text))
$retired$;
CREATE FUNCTION crest_private.owner_mixed_fee_body(fee crest.money_account_fees) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $body$
 SELECT crest_private.owner_custody_fee_body(fee)||jsonb_build_object('personalFunding',jsonb_build_object('kind',s.personal_kind,'cents',s.personal_cents::text,'mappingId',s.mapping_id,'confirmed',true,'evidence',s.evidence,'reason',s.reason))
 FROM crest.owner_funding_splits s WHERE(s.business_id,s.money_account_fee_id)=(fee.business_id,fee.id)
$body$;
CREATE FUNCTION crest_private.owner_mixed_fee_receipt(fee crest.money_account_fees) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $receipt$
 SELECT crest_private.money_account_fee_receipt(fee)||jsonb_build_object('schemaVersion',3,'custody',jsonb_build_object('movementId',m.id,'cents',s.custody_cents::text,'selectedSlices',crest_private.owner_mixed_fee_body(fee)->'selectedSlices'),
 'personalFunding',(crest_private.owner_mixed_fee_body(fee)->'personalFunding')||jsonb_build_object('splitId',s.id,'ownerId',s.owner_actor_id,'accountId',s.account_id,'originId',CASE WHEN s.personal_kind='contribution' THEN(SELECT l.id FROM crest.owner_contribution_lots l WHERE(l.business_id,l.source_funding_split_id)=(s.business_id,s.id)) ELSE(SELECT l.id FROM crest.owner_obligations l WHERE(l.business_id,l.source_funding_split_id)=(s.business_id,s.id)) END))
 FROM crest.owner_funding_splits s LEFT JOIN crest.owner_custody_movements m ON(m.business_id,m.event_id)=(s.business_id,s.event_id) WHERE(s.business_id,s.money_account_fee_id)=(fee.business_id,fee.id)
$receipt$;
REVOKE ALL ON FUNCTION crest_private.owner_mixed_fee_slices(jsonb),crest_private.owner_mixed_fee_personal(jsonb),crest_private.owner_mixed_fee_ids_retired(uuid,uuid,uuid,uuid),crest_private.owner_mixed_fee_body(crest.money_account_fees),crest_private.owner_mixed_fee_receipt(crest.money_account_fees) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.owner_mixed_fee_slices(jsonb),crest_private.owner_mixed_fee_personal(jsonb),crest_private.owner_mixed_fee_ids_retired(uuid,uuid,uuid,uuid),crest_private.owner_mixed_fee_receipt(crest.money_account_fees) TO crest_finance_account_owner;
