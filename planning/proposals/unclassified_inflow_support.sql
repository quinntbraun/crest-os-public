-- Held P35 support, assembled only after the exact predecessor guard.
-- No normal-runtime command grant or registration is added here.
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
DO $typed$ DECLARE expression text;other_ids text;BEGIN
 SELECT pg_get_expr(conbin,conrelid) INTO STRICT expression FROM pg_constraint WHERE conrelid='crest.funding_origins'::regclass AND conname='funding_one_typed_origin';
 ALTER TABLE crest.funding_origins DROP CONSTRAINT funding_one_typed_origin;
 EXECUTE format('ALTER TABLE crest.funding_origins ADD CONSTRAINT funding_one_typed_origin CHECK((%s) OR(payment_id IS NULL AND customer_id IS NULL AND opening_root_id IS NULL AND opening_cutover_id IS NULL))',expression);
 -- The third branch must pass bidirectional deferred P35 verification below.
 -- No new column changes historical receipt/opening row fingerprints.
 SELECT pg_get_expr(conbin,conrelid) INTO STRICT expression FROM pg_constraint WHERE conrelid='crest.financial_events'::regclass AND conname='finance_event_typed_source';
 SELECT string_agg(format('%I',attname),',' ORDER BY attnum) INTO other_ids FROM pg_attribute WHERE attrelid='crest.financial_events'::regclass AND attnum>0 AND NOT attisdropped AND attname LIKE '%\_id' ESCAPE '\' AND attname NOT IN('business_id','group_id','period_id','unclassified_money_item_id');
 ALTER TABLE crest.financial_events DROP CONSTRAINT finance_event_typed_source;
 EXECUTE format('ALTER TABLE crest.financial_events ADD CONSTRAINT finance_event_typed_source CHECK((%s) OR(unclassified_money_item_id IS NOT NULL AND template=''P35'' AND template_version=1 AND event_sequence=1 AND zero_effect_reason IS NULL AND num_nonnulls(%s)=0) IS TRUE)',expression,other_ids);
 SELECT pg_get_expr(conbin,conrelid) INTO STRICT expression FROM pg_constraint WHERE conrelid='crest.journal_lines'::regclass AND conname='finance_journal_line_typed_source';
 SELECT string_agg(format('%I',attname),',' ORDER BY attnum) INTO other_ids FROM pg_attribute WHERE attrelid='crest.journal_lines'::regclass AND attnum>0 AND NOT attisdropped AND attname LIKE '%\_id' ESCAPE '\' AND attname NOT IN('business_id','entry_id','account_id','fixed_mapping_id','money_movement_id','unclassified_money_item_id');
 ALTER TABLE crest.journal_lines DROP CONSTRAINT finance_journal_line_typed_source;
 EXECUTE format('ALTER TABLE crest.journal_lines ADD CONSTRAINT finance_journal_line_typed_source CHECK((%s) OR(unclassified_money_item_id IS NOT NULL AND num_nonnulls(%s)=0 AND ((purpose=''unclassified_inflow_clearing'' AND fixed_mapping_id IS NOT NULL AND money_movement_id IS NULL AND debit_cents=0 AND credit_cents>0) OR(purpose=''unclassified_inflow_money'' AND fixed_mapping_id IS NULL AND money_movement_id IS NOT NULL AND debit_cents>0 AND credit_cents=0))) IS TRUE)',expression,other_ids);
END $typed$;
GRANT SELECT,INSERT ON crest.funding_origins,crest.funding_partitions TO crest_finance_account_owner;
CREATE POLICY unclassified_inflow_origin_read ON crest.funding_origins FOR SELECT TO crest_finance_account_owner USING(business_id=nullif(current_setting('crest.business_id',true),'')::uuid);
CREATE POLICY unclassified_inflow_partition_read ON crest.funding_partitions FOR SELECT TO crest_finance_account_owner USING(business_id=nullif(current_setting('crest.business_id',true),'')::uuid);
DO $policies$ DECLARE source text;BEGIN
 FOREACH source IN ARRAY ARRAY['unclassified_money_items','external_money_evidence','money_movements','atomic_finance_groups','financial_events','journal_entries','journal_lines','funding_origins','funding_partitions'] LOOP
 EXECUTE format('CREATE POLICY unclassified_inflow_append ON crest.%I FOR INSERT TO crest_finance_account_owner WITH CHECK(business_id=nullif(current_setting(''crest.business_id'',true),'''')::uuid AND EXISTS(SELECT FROM crest_private.operations o WHERE o.business_id=nullif(current_setting(''crest.business_id'',true),'''')::uuid AND o.operation_id=nullif(current_setting(''crest.operation_id'',true),'''')::uuid AND o.actor_id=nullif(current_setting(''crest.actor_id'',true),'''')::uuid AND o.command_type=''finance.unclassified_inflow.record'' AND o.state=''pending''))',source);
 END LOOP;
END $policies$;
CREATE POLICY unclassified_inflow_operation_claim ON crest_private.operations FOR INSERT TO crest_finance_account_owner WITH CHECK(command_type='finance.unclassified_inflow.record' AND schema_version=1 AND state='pending' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND created_by=actor_id AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND origin='manual' AND import_row_id IS NULL);
CREATE POLICY unclassified_inflow_operation_finish ON crest_private.operations FOR UPDATE TO crest_finance_account_owner USING(command_type='finance.unclassified_inflow.record' AND state='pending' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid) WITH CHECK(command_type='finance.unclassified_inflow.record' AND state='committed' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
CREATE POLICY unclassified_inflow_operation_integrity ON crest_private.operations FOR SELECT TO crest_finance_integrity_owner USING(command_type='finance.unclassified_inflow.record');
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
DO $dispatch$ DECLARE signature text;definition text;body text;changed text;prefix text;position integer;BEGIN
 FOREACH signature IN ARRAY ARRAY['crest_private.verify_finance_event_posting(uuid,uuid)','crest_private.verify_unclassified_outflow_item()','crest_private.verify_direct_receipt_rows()'] LOOP
 SELECT pg_get_functiondef(p.oid),p.prosrc INTO STRICT definition,body FROM pg_proc p WHERE p.oid=signature::regprocedure AND p.proowner='crest_finance_integrity_owner'::regrole;
 IF signature='crest_private.verify_finance_event_posting(uuid,uuid)' THEN
  prefix:=' IF EXISTS(SELECT FROM crest.financial_events WHERE business_id=$1 AND id=$2 AND template=''P35'' AND unclassified_money_item_id IS NOT NULL) THEN PERFORM crest_private.verify_unclassified_inflow($1,$2);RETURN;END IF;';
 ELSIF signature='crest_private.verify_unclassified_outflow_item()' THEN
  prefix:=' IF NEW.kind=''inflow'' THEN PERFORM crest_private.verify_unclassified_inflow(NEW.business_id,NEW.event_id);RETURN NULL;END IF;';
 ELSE
  prefix:=$origin_dispatch$
 IF TG_TABLE_NAME='funding_origins' THEN
  IF NEW.payment_id IS NULL AND NEW.opening_root_id IS NULL AND NEW.opening_cutover_id IS NULL THEN
   SELECT i.event_id INTO source_event FROM crest.unclassified_money_items i WHERE(i.business_id,i.funding_origin_id,i.kind)=(NEW.business_id,NEW.id,'inflow');
   IF source_event IS NULL THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_INFLOW_ORIGIN_REQUIRED';END IF;
   PERFORM crest_private.verify_unclassified_inflow(NEW.business_id,source_event);RETURN NULL;
  END IF;
 ELSIF TG_TABLE_NAME='funding_partitions' THEN
  IF EXISTS(SELECT FROM crest.funding_origins f WHERE(f.business_id,f.id)=(NEW.business_id,NEW.origin_id) AND f.payment_id IS NULL AND f.opening_root_id IS NULL AND f.opening_cutover_id IS NULL) THEN
   SELECT i.event_id INTO source_event FROM crest.unclassified_money_items i WHERE(i.business_id,i.funding_origin_id,i.kind)=(NEW.business_id,NEW.origin_id,'inflow');
   IF source_event IS NULL THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_INFLOW_ORIGIN_REQUIRED';END IF;
   PERFORM crest_private.verify_unclassified_inflow(NEW.business_id,source_event);RETURN NULL;
  END IF;
 END IF;
$origin_dispatch$;
 END IF;
 position:=strpos(body,'BEGIN');IF position=0 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='UNCLASSIFIED_INFLOW_DISPATCH_REQUIRED';END IF;
 changed:=substring(body FROM 1 FOR position+4)||prefix||substring(body FROM position+5);
 IF changed=body THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='UNCLASSIFIED_INFLOW_DISPATCH_REQUIRED';END IF;
 EXECUTE replace(definition,body,changed);
 END LOOP;
END $dispatch$;
CREATE FUNCTION crest_private.verify_unclassified_inflow_operation() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $operation$
DECLARE item crest.unclassified_money_items;BEGIN
 SELECT * INTO item FROM crest.unclassified_money_items WHERE(business_id,operation_id,created_by,kind)=(NEW.business_id,NEW.operation_id,NEW.actor_id,'inflow');
 IF item.id IS NULL THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_INFLOW_OPERATION_SOURCE_REQUIRED';END IF;
 PERFORM crest_private.verify_unclassified_inflow(item.business_id,item.event_id);RETURN NULL;
END $operation$;
REVOKE ALL ON FUNCTION crest_private.verify_unclassified_inflow_operation() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.verify_unclassified_inflow_operation() TO crest_schema_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
SET LOCAL ROLE crest_schema_owner;
CREATE CONSTRAINT TRIGGER unclassified_inflow_operation_posted AFTER INSERT OR UPDATE ON crest_private.operations DEFERRABLE INITIALLY DEFERRED FOR EACH ROW WHEN(NEW.command_type='finance.unclassified_inflow.record' AND NEW.state='committed') EXECUTE FUNCTION crest_private.verify_unclassified_inflow_operation();
RESET ROLE;
