-- Held P34 ordinary-expense cost source. No normal runtime grant/admission.
RESET ROLE;
DO $base$ BEGIN
 IF NOT EXISTS(SELECT FROM pg_proc WHERE oid='crest_private.verify_unclassified_distribution(uuid,uuid)'::regprocedure AND proowner='crest_finance_integrity_owner'::regrole AND encode(sha256(convert_to(prosrc,'UTF8')),'hex')='57bf23701b49bfb10d8f7c4b008cb5bd3db40dbe960cfc882d2c4a2dccf35b74') THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='UNCLASSIFIED_EXPENSE_BASE_REQUIRED';END IF;
 IF NOT EXISTS(SELECT FROM pg_proc WHERE oid='crest_private.valid_unclassified_distribution_request(jsonb)'::regprocedure AND proowner='crest_finance_account_owner'::regrole AND encode(sha256(convert_to(prosrc,'UTF8')),'hex')='aedec9e207f92e9df2c31398edd6e661fddc48a6e54fd1a681e1c8105a947042') THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='UNCLASSIFIED_EXPENSE_VALIDATOR_BASE_REQUIRED';END IF;
END $base$;
SET LOCAL ROLE crest_schema_owner;
CREATE TABLE crest.unclassified_expense_resolutions(
 id uuid PRIMARY KEY,business_id uuid NOT NULL,category_mapping_id uuid NOT NULL,
 incurred_on date NOT NULL CHECK(incurred_on BETWEEN DATE '0001-01-01' AND DATE '9999-12-31'),
 description text NOT NULL CHECK(char_length(description) BETWEEN 1 AND 500 AND btrim(description)=description AND description!~'[[:cntrl:]]'),
 vendor text,unknown_vendor_reason text,
 purchase_tax_cents bigint NOT NULL CHECK(purchase_tax_cents>=0),
 purchase_tax_treatment text NOT NULL CHECK((purchase_tax_treatment='none' AND purchase_tax_cents=0) OR(purchase_tax_treatment='verified_nonrecoverable' AND purchase_tax_cents>0)),
 request jsonb NOT NULL CHECK(jsonb_typeof(request)='object' AND octet_length(request::text)<=131072),
 UNIQUE(business_id,id),
 FOREIGN KEY(business_id,id) REFERENCES crest.unclassified_outflow_resolutions(business_id,id),
 FOREIGN KEY(business_id,category_mapping_id) REFERENCES crest.account_mapping_versions(business_id,id),
 CHECK((vendor IS NOT NULL AND unknown_vendor_reason IS NULL) OR(vendor IS NULL AND unknown_vendor_reason IS NOT NULL))
);
ALTER TABLE crest.unclassified_expense_resolutions ENABLE ROW LEVEL SECURITY;
ALTER TABLE crest.unclassified_expense_resolutions FORCE ROW LEVEL SECURITY;
REVOKE ALL ON crest.unclassified_expense_resolutions FROM PUBLIC;
GRANT SELECT,INSERT ON crest.unclassified_expense_resolutions TO crest_finance_account_owner;
GRANT SELECT ON crest.unclassified_expense_resolutions TO crest_finance_integrity_owner;
CREATE POLICY expense_resolution_integrity ON crest.unclassified_expense_resolutions FOR SELECT TO crest_finance_integrity_owner USING(true);
CREATE POLICY expense_resolution_read ON crest.unclassified_expense_resolutions FOR SELECT TO crest_finance_account_owner USING(business_id=nullif(current_setting('crest.business_id',true),'')::uuid);
CREATE TRIGGER retained_update BEFORE UPDATE ON crest.unclassified_expense_resolutions FOR EACH ROW EXECUTE FUNCTION crest_private.reject_command_history_removal();
CREATE TRIGGER retained_delete BEFORE DELETE ON crest.unclassified_expense_resolutions FOR EACH ROW EXECUTE FUNCTION crest_private.reject_command_history_removal();
CREATE TRIGGER retained_truncate BEFORE TRUNCATE ON crest.unclassified_expense_resolutions FOR EACH STATEMENT EXECUTE FUNCTION crest_private.reject_command_history_removal();
DO $journal$ DECLARE expression text;ids text;BEGIN
 SELECT pg_get_expr(conbin,conrelid) INTO STRICT expression FROM pg_constraint WHERE conrelid='crest.journal_lines'::regclass AND conname='finance_journal_line_typed_source';
 IF(SELECT encode(sha256(convert_to(pg_get_constraintdef(oid,false),'UTF8')),'hex') FROM pg_constraint WHERE conrelid='crest.journal_lines'::regclass AND conname='finance_journal_line_typed_source')<>'0bc76fbb3eabc93324ea28bd9cd55340da4b31e2995274c9a1b06ba67e8b82d7' THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='UNCLASSIFIED_EXPENSE_JOURNAL_BASE_REQUIRED';END IF;
 SELECT string_agg(format('%I',attname),',' ORDER BY attnum) INTO ids FROM pg_attribute WHERE attrelid='crest.journal_lines'::regclass AND attnum>0 AND NOT attisdropped AND attname LIKE '%\_id' ESCAPE '\' AND attname NOT IN('business_id','entry_id','account_id','fixed_mapping_id');
 ALTER TABLE crest.journal_lines DROP CONSTRAINT finance_journal_line_typed_source;
 EXECUTE format('ALTER TABLE crest.journal_lines ADD CONSTRAINT finance_journal_line_typed_source CHECK((%s) OR((purpose IN(''unclassified_expense_target'',''unclassified_expense_clearing'') AND fixed_mapping_id IS NOT NULL AND num_nonnulls(%s)=0) IS TRUE))',expression,ids);
END $journal$;
DO $policies$ DECLARE source text;BEGIN
 FOREACH source IN ARRAY ARRAY['unclassified_expense_resolutions','unclassified_outflow_resolutions','atomic_finance_groups','financial_events','journal_entries','journal_lines'] LOOP
 EXECUTE format('CREATE POLICY expense_resolution_append ON crest.%I FOR INSERT TO crest_finance_account_owner WITH CHECK(business_id=nullif(current_setting(''crest.business_id'',true),'''')::uuid AND EXISTS(SELECT FROM crest_private.operations o WHERE o.business_id=nullif(current_setting(''crest.business_id'',true),'''')::uuid AND o.operation_id=nullif(current_setting(''crest.operation_id'',true),'''')::uuid AND o.actor_id=nullif(current_setting(''crest.actor_id'',true),'''')::uuid AND o.command_type=''finance.unclassified_outflow.expense'' AND o.state=''pending''))',source);
 END LOOP;
END $policies$;
CREATE POLICY expense_resolution_operation_read ON crest_private.operations FOR SELECT TO crest_finance_account_owner USING(command_type='finance.unclassified_outflow.expense' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
CREATE POLICY expense_resolution_operation_claim ON crest_private.operations FOR INSERT TO crest_finance_account_owner WITH CHECK(command_type='finance.unclassified_outflow.expense' AND schema_version=1 AND state='pending' AND origin='manual' AND import_row_id IS NULL AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND created_by=actor_id AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
CREATE POLICY expense_resolution_operation_finish ON crest_private.operations FOR UPDATE TO crest_finance_account_owner USING(command_type='finance.unclassified_outflow.expense' AND state='pending' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid) WITH CHECK(command_type='finance.unclassified_outflow.expense' AND state='committed' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid);
CREATE POLICY expense_resolution_operation_integrity ON crest_private.operations FOR SELECT TO crest_finance_integrity_owner USING(command_type='finance.unclassified_outflow.expense');
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_private.valid_unclassified_expense_request(body jsonb) RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path=pg_catalog,pg_temp AS $valid$
 SELECT coalesce(crest_private.valid_unclassified_distribution_request((body-ARRAY['cost','categoryPurpose','categoryMappingId'])||jsonb_build_object('ownerMappingId',body->'categoryMappingId')) AND NOT body?'ownerMappingId' AND crest_private.expense_category_mapping_purpose(body->>'categoryPurpose')
 AND jsonb_typeof(body->'cost')='object' AND body->'cost' ?& ARRAY['incurredOn','description','vendor','unknownVendorReason','purchaseTaxCents','purchaseTaxTreatment'] AND(body->'cost')-ARRAY['incurredOn','description','vendor','unknownVendorReason','purchaseTaxCents','purchaseTaxTreatment']='{}'::jsonb
 AND jsonb_typeof(body->'cost'->'incurredOn')='string' AND body->'cost'->>'incurredOn'~'^[0-9]{4}-[0-9]{2}-[0-9]{2}$' AND body->'cost'->>'incurredOn'<=body->>'effectiveOn' AND crest_private.business_transfer_text(body->'cost'->'description',500)
 AND((crest_private.business_transfer_text(body->'cost'->'vendor',200) AND body->'cost'->'unknownVendorReason'='null'::jsonb) OR(body->'cost'->'vendor'='null'::jsonb AND crest_private.business_transfer_text(body->'cost'->'unknownVendorReason',1000)))
 AND CASE WHEN jsonb_typeof(body->'cost'->'purchaseTaxCents')='string' AND body->'cost'->>'purchaseTaxCents'~'^(0|[1-9][0-9]{0,18})$' THEN(body->'cost'->>'purchaseTaxCents')::numeric<=(body->>'cents')::numeric ELSE false END
 AND((body->'cost'->>'purchaseTaxTreatment'='none' AND body->'cost'->>'purchaseTaxCents'='0') OR(body->'cost'->>'purchaseTaxTreatment'='verified_nonrecoverable' AND(body->'cost'->>'purchaseTaxCents')::numeric>0)),false);
$valid$;
REVOKE ALL ON FUNCTION crest_private.valid_unclassified_expense_request(jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.valid_unclassified_expense_request(jsonb) TO crest_finance_integrity_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_account_owner;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.unclassified_expense_source_sha(business uuid,actor uuid,epoch uuid,event uuid,period uuid,generation bigint,zone text,economic_on date,clearing_mapping uuid,category_mapping uuid,body jsonb) RETURNS text LANGUAGE sql IMMUTABLE SET search_path=pg_catalog,pg_temp AS $sha$
 SELECT encode(sha256(convert_to(jsonb_build_array('crest.unclassified-expense.v1',business,actor,epoch,event,period,generation::text,zone,to_char(economic_on,'YYYY-MM-DD'),clearing_mapping,category_mapping,body)::text,'UTF8')),'hex');
$sha$;
CREATE FUNCTION crest_private.unclassified_expense_receipt(r crest.unclassified_outflow_resolutions,d crest.unclassified_expense_resolutions) RETURNS jsonb LANGUAGE sql IMMUTABLE SET search_path=pg_catalog,pg_temp AS $receipt$
 SELECT jsonb_build_object('schemaVersion',1,'businessId',r.business_id,'resolutionId',r.id,'itemId',r.item_id,'operationId',r.operation_id,'eventId',r.event_id,'body',d.request,'sourceSha256',r.source_sha256,'revision',r.revision::text,'historySha256',r.history_sha256,'unresolvedCents',r.unresolved_after::text,'moneyMovementRecorded',false);
$receipt$;
REVOKE ALL ON FUNCTION crest_private.unclassified_expense_source_sha(uuid,uuid,uuid,uuid,uuid,bigint,text,date,uuid,uuid,jsonb),crest_private.unclassified_expense_receipt(crest.unclassified_outflow_resolutions,crest.unclassified_expense_resolutions) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.unclassified_expense_source_sha(uuid,uuid,uuid,uuid,uuid,bigint,text,date,uuid,uuid,jsonb),crest_private.unclassified_expense_receipt(crest.unclassified_outflow_resolutions,crest.unclassified_expense_resolutions) TO crest_finance_account_owner;
-- Clone the complete accepted proof and change only the named source family,
-- explicit category mapping, purchase source and separate tax-range checks.
DO $proof$ DECLARE definition text;BEGIN
 SELECT pg_get_functiondef('crest_private.verify_unclassified_distribution(uuid,uuid)'::regprocedure) INTO definition;
 definition:=replace(replace(replace(replace(replace(replace(replace(replace(replace(definition,'verify_unclassified_distribution','verify_unclassified_expense'),'unclassified_owner_distribution_resolutions','unclassified_expense_resolutions'),'unclassified_distribution_receipt','unclassified_expense_receipt'),'valid_unclassified_distribution_request','valid_unclassified_expense_request'),'unclassified_distribution_source_sha','unclassified_expense_source_sha'),'finance.unclassified_outflow.distribution','finance.unclassified_outflow.expense'),'owner_distribution','ordinary_expense'),'owner_mapping_id','category_mapping_id'),'ownerMappingId','categoryMappingId');
 definition:=replace(definition,'UNCLASSIFIED_DISTRIBUTION_','UNCLASSIFIED_EXPENSE_');
 definition:=replace(definition,'''owner_draw''','(body->>''categoryPurpose'')');
 definition:=replace(definition,'unclassified_distribution_target','unclassified_expense_target');definition:=replace(definition,'unclassified_distribution_clearing','unclassified_expense_clearing');
 definition:=replace(definition,'''ordinary_expense'',1,i.actual_on,NULL::uuid,NULL::uuid','''ordinary_expense'',1,d.incurred_on,NULL::uuid,NULL::uuid');
 definition:=replace(definition,'OR body->>''expectedRevision''',E'OR (body->''cost''->>''incurredOn'',body->''cost''->>''description'',body->''cost''->>''vendor'',body->''cost''->>''unknownVendorReason'',body->''cost''->>''purchaseTaxCents'',body->''cost''->>''purchaseTaxTreatment'') IS DISTINCT FROM(to_char(d.incurred_on,''YYYY-MM-DD''),d.description,d.vendor,d.unknown_vendor_reason,d.purchase_tax_cents::text,d.purchase_tax_treatment)\n OR body->>''expectedRevision''');
 definition:=replace(definition,'IF m.purpose<>','IF a.account_type<>''expense'' OR a.control_kind IS NOT NULL OR a.report_role<>''expense'' OR m.purpose<>');
 definition:=replace(definition,'END $function$',E'IF reverse AND (\n (d.incurred_on,d.description,d.vendor,d.unknown_vendor_reason) IS DISTINCT FROM(parent_detail.incurred_on,parent_detail.description,parent_detail.vendor,parent_detail.unknown_vendor_reason)\n OR d.request->>''categoryPurpose'' IS DISTINCT FROM parent_detail.request->>''categoryPurpose''\n OR (SELECT coalesce(sum(x.purchase_tax_cents::numeric),0)>parent_detail.purchase_tax_cents::numeric OR coalesce(sum(q.cents::numeric-x.purchase_tax_cents::numeric),0)>parent.cents::numeric-parent_detail.purchase_tax_cents::numeric FROM crest.unclassified_outflow_resolutions q JOIN crest.unclassified_expense_resolutions x ON(x.business_id,x.id)=(q.business_id,q.id) WHERE(q.business_id,q.item_id,q.reverses_id)=(business,r.item_id,parent.id))\n ) THEN RAISE EXCEPTION USING ERRCODE=''23514'',MESSAGE=''UNCLASSIFIED_EXPENSE_TAX_RANGE_REQUIRED'';END IF;\nEND $function$');
 IF strpos(definition,'UNCLASSIFIED_EXPENSE_TAX_RANGE_REQUIRED')=0 OR strpos(definition,'d.purchase_tax_cents::text')=0 OR strpos(definition,'unclassified_owner_distribution_resolutions')>0 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='UNCLASSIFIED_EXPENSE_PROOF_CONSTRUCTION_REQUIRED';END IF;EXECUTE definition;
END $proof$;
CREATE FUNCTION crest_private.verify_unclassified_resolution_event(business uuid,event uuid) RETURNS void LANGUAGE plpgsql SET search_path=pg_catalog,pg_temp SET row_security=on AS $event$
DECLARE cause text;BEGIN
 SELECT r.cause INTO cause FROM crest.unclassified_outflow_resolutions r WHERE(r.business_id,r.event_id)=(business,event);
 IF cause='owner_distribution' THEN PERFORM crest_private.verify_unclassified_distribution(business,event);
 ELSIF cause='ordinary_expense' THEN PERFORM crest_private.verify_unclassified_expense(business,event);
 ELSE RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_RESOLUTION_TYPED_SOURCE_REQUIRED';END IF;
END $event$;
DO $history$ DECLARE definition text;BEGIN
 IF(SELECT encode(sha256(convert_to(prosrc,'UTF8')),'hex') FROM pg_proc WHERE oid='crest_private.unclassified_resolution_history(uuid,uuid,uuid,date)'::regprocedure)<>'8d3729c0c29bd6ef37e982a44fb53861e7a9c9756872a16c9104908e8c3dd2a3' THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='UNCLASSIFIED_EXPENSE_HISTORY_BASE_REQUIRED';END IF;
 SELECT pg_get_functiondef('crest_private.unclassified_resolution_history(uuid,uuid,uuid,date)'::regprocedure) INTO definition;
 definition:=replace(replace(replace(replace(definition,'unclassified_resolution_history(','unclassified_resolution_history_v3('),'verify_unclassified_distribution(','verify_unclassified_resolution_event('),'crest.unclassified-outflow-resolution-history.v2','crest.unclassified-outflow-resolution-history.v3'),'jsonb_build_array(''owner_distribution'')','jsonb_build_array(''owner_distribution'',''ordinary_expense'')');EXECUTE definition;
 -- Preserve the complete old posting dispatcher and source-row callback except
 -- for selecting the mandatory typed proof for the recorded cause.
 SELECT pg_get_functiondef('crest_private.verify_finance_event_posting(uuid,uuid)'::regprocedure) INTO definition;IF strpos(definition,'verify_unclassified_distribution($1,$2)')=0 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='UNCLASSIFIED_EXPENSE_DISPATCH_BASE_REQUIRED';END IF;EXECUTE replace(definition,'verify_unclassified_distribution($1,$2)','verify_unclassified_resolution_event($1,$2)');
 SELECT pg_get_functiondef('crest_private.verify_unclassified_distribution_row()'::regprocedure) INTO definition;EXECUTE replace(definition,'verify_unclassified_distribution(r.business_id,r.event_id)','verify_unclassified_resolution_event(r.business_id,r.event_id)');
 SELECT pg_get_functiondef('crest_private.verify_unclassified_distribution_operation()'::regprocedure) INTO definition;definition:=replace(replace(definition,'verify_unclassified_distribution_operation','verify_unclassified_expense_operation'),'verify_unclassified_distribution(r.business_id,r.event_id)','verify_unclassified_expense(r.business_id,r.event_id)');EXECUTE definition;
END $history$;
REVOKE ALL ON FUNCTION crest_private.verify_unclassified_expense(uuid,uuid),crest_private.verify_unclassified_resolution_event(uuid,uuid),crest_private.unclassified_resolution_history_v3(uuid,uuid,uuid,date),crest_private.verify_unclassified_expense_operation() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.unclassified_resolution_history_v3(uuid,uuid,uuid,date) TO crest_finance_account_owner;
GRANT EXECUTE ON FUNCTION crest_private.verify_unclassified_expense_operation() TO crest_schema_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
SET LOCAL ROLE crest_schema_owner;
CREATE CONSTRAINT TRIGGER expense_resolution_detail_posted AFTER INSERT ON crest.unclassified_expense_resolutions DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION crest_private.verify_unclassified_distribution_row();
CREATE CONSTRAINT TRIGGER expense_resolution_operation_posted AFTER INSERT OR UPDATE ON crest_private.operations DEFERRABLE INITIALLY DEFERRED FOR EACH ROW WHEN(NEW.command_type='finance.unclassified_outflow.expense' AND NEW.state='committed') EXECUTE FUNCTION crest_private.verify_unclassified_expense_operation();
RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
DO $commands$ DECLARE definition text;BEGIN
 IF(SELECT encode(sha256(convert_to(prosrc,'UTF8')),'hex') FROM pg_proc WHERE oid='crest_commands.record_fictional_unclassified_owner_distribution(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,jsonb)'::regprocedure)<>'8c4b0722f573f767fe6b41db2c39f83a871cb019f664c229fa5f0158698bb9c8' THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='UNCLASSIFIED_EXPENSE_COMMAND_BASE_REQUIRED';END IF;
 SELECT pg_get_functiondef('crest_commands.record_fictional_unclassified_owner_distribution(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,jsonb)'::regprocedure) INTO definition;
 -- Existing distribution operations may follow a supported expense entry;
 -- their receipt and all classification-specific checks stay unchanged.
 EXECUTE replace(definition,'unclassified_resolution_history(','unclassified_resolution_history_v3(');
 definition:=replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(definition,'record_fictional_unclassified_owner_distribution','record_fictional_unclassified_expense'),'unclassified_owner_distribution_resolutions','unclassified_expense_resolutions'),'unclassified_distribution_receipt','unclassified_expense_receipt'),'valid_unclassified_distribution_request','valid_unclassified_expense_request'),'unclassified_distribution_source_sha','unclassified_expense_source_sha'),'finance.unclassified_outflow.distribution','finance.unclassified_outflow.expense'),'owner_distribution','ordinary_expense'),'owner_mapping_id','category_mapping_id'),'ownerMappingId','categoryMappingId'),'unclassified_resolution_history(','unclassified_resolution_history_v3(');
 definition:=replace(definition,'UNCLASSIFIED_DISTRIBUTION_','UNCLASSIFIED_EXPENSE_');definition:=replace(definition,'''owner_draw''','(body->>''categoryPurpose'')');definition:=replace(definition,'unclassified_distribution_target','unclassified_expense_target');definition:=replace(definition,'unclassified_distribution_clearing','unclassified_expense_clearing');
 definition:=replace(definition,'IF NOT crest_private.fixed_finance_mapping_matches','IF a.account_type<>''expense'' OR a.control_kind IS NOT NULL OR a.report_role<>''expense'' OR NOT crest_private.fixed_finance_mapping_matches');
 definition:=replace(definition,'auth->>''timezone'',i.actual_on,clearing.id','auth->>''timezone'',(body->''cost''->>''incurredOn'')::date,clearing.id');
 definition:=replace(definition,'''economicOn'',to_char(i.actual_on,''YYYY-MM-DD'')','''economicOn'',body->''cost''->>''incurredOn''');
 definition:=replace(definition,'''ordinary_expense'',amount,i.actual_on','''ordinary_expense'',amount,(body->''cost''->>''incurredOn'')::date');
 definition:=replace(definition,'(id,business_id,category_mapping_id,request) VALUES(r.id,business,m.id,body)','(id,business_id,category_mapping_id,incurred_on,description,vendor,unknown_vendor_reason,purchase_tax_cents,purchase_tax_treatment,request) VALUES(r.id,business,m.id,(body->''cost''->>''incurredOn'')::date,body->''cost''->>''description'',body->''cost''->>''vendor'',body->''cost''->>''unknownVendorReason'',(body->''cost''->>''purchaseTaxCents'')::bigint,body->''cost''->>''purchaseTaxTreatment'',body)');EXECUTE definition;
 SELECT pg_get_functiondef('crest_commands.lookup_fictional_unclassified_owner_distribution(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,jsonb)'::regprocedure) INTO definition;
 EXECUTE replace(definition,'unclassified_resolution_history(','unclassified_resolution_history_v3(');
 definition:=replace(replace(replace(replace(replace(replace(definition,'lookup_fictional_unclassified_owner_distribution','lookup_fictional_unclassified_expense'),'unclassified_owner_distribution_resolutions','unclassified_expense_resolutions'),'valid_unclassified_distribution_request','valid_unclassified_expense_request'),'unclassified_distribution_receipt','unclassified_expense_receipt'),'finance.unclassified_outflow.distribution','finance.unclassified_outflow.expense'),'unclassified_resolution_history(','unclassified_resolution_history_v3(');EXECUTE definition;
 SELECT pg_get_functiondef('crest_commands.read_fictional_unclassified_outflow_resolution_history(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid)'::regprocedure) INTO definition;EXECUTE replace(replace(definition,'read_fictional_unclassified_outflow_resolution_history(','read_fictional_unclassified_outflow_resolution_history_v3('),'unclassified_resolution_history(','unclassified_resolution_history_v3(');
END $commands$;
REVOKE ALL ON FUNCTION crest_commands.record_fictional_unclassified_expense(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,jsonb),crest_commands.lookup_fictional_unclassified_expense(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,jsonb),crest_commands.read_fictional_unclassified_outflow_resolution_history_v3(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
