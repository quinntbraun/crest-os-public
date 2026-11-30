-- Held167 owner cancellation state reads. Mutation commands retain their originals.
RESET ROLE;
DO $base$ BEGIN
 IF (SELECT count(*) FROM supabase_migrations.schema_migrations)<>166 OR to_regprocedure('crest_commands.read_fictional_period_close_cost_inventory_v3(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint)') IS NULL OR to_regprocedure('crest_private.require_supplier_original_source_writable(uuid,uuid)') IS NULL THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='SUPPLIER_CANCEL_CONTROLS_BASE_REQUIRED';END IF;
END $base$;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.read_fictional_supplier_draft_cancellation(credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,bill uuid) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $state$
DECLARE revision bigint;operation uuid;result jsonb;originals jsonb;
BEGIN
 IF bill IS NULL THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='SUPPLIER_CANCEL_INPUT_REQUIRED';END IF;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);PERFORM set_config('crest.business_id',business::text,true);
 PERFORM id FROM crest_private.finance_controls WHERE business_id=business FOR SHARE;
 SELECT d.revision INTO revision FROM crest.supplier_bill_draft_revisions d WHERE d.business_id=business AND d.bill_id=bill ORDER BY d.revision DESC LIMIT 1;
 IF revision IS NULL THEN RETURN jsonb_build_object('state','absent');END IF;
 SELECT o.operation_id INTO operation FROM crest_private.operations o WHERE o.business_id=business AND o.command_type='finance.supplier_draft.cancel' AND o.state='committed' AND o.result->>'billId'=bill::text;
 SELECT coalesce(jsonb_agg(jsonb_build_object('id',o.id,'billRevision',o.bill_revision::text,'documentReference',o.document_reference,'sha256',o.file_sha256,'mediaType',o.media_type) ORDER BY o.id),'[]'::jsonb) INTO originals FROM crest.supplier_bill_originals o WHERE o.business_id=business AND o.bill_id=bill;IF jsonb_array_length(originals)>1000 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='SUPPLIER_CANCEL_CAPACITY_REQUIRED';END IF;
 IF operation IS NULL THEN result:=jsonb_build_object('state','active','originals',originals,'draft',crest_private.close_cost_original_item(business,'supplier_bill_draft',bill,revision));
 ELSE result:=jsonb_build_object('state','cancelled','originals',originals,'receipt',crest_private.supplier_draft_cancellation_receipt(business,operation));END IF;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);RETURN result;
END $state$;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_supplier_draft_cancellation(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid) FROM PUBLIC;
CREATE FUNCTION crest_commands.read_fictional_supplier_draft_cancellation_states(credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,bills uuid[]) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $states$
DECLARE bill uuid;states jsonb:='[]';
BEGIN
 IF bills IS NULL OR cardinality(bills) NOT BETWEEN 1 AND 8 OR array_position(bills,NULL) IS NOT NULL OR cardinality(bills)<>(SELECT count(DISTINCT value) FROM unnest(bills)value) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='SUPPLIER_CANCEL_INPUT_REQUIRED';END IF;
 FOREACH bill IN ARRAY bills LOOP states:=states||jsonb_build_array(crest_commands.read_fictional_supplier_draft_cancellation($1,$2,$3,$4,$5,$6,$7,$8,bill));END LOOP;
 IF octet_length(states::text)>524288 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='SUPPLIER_CANCEL_CAPACITY_REQUIRED';END IF;
 RETURN jsonb_build_object('schemaVersion',1,'businessId',business,'states',states);
END $states$;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_supplier_draft_cancellation_states(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid[]) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
