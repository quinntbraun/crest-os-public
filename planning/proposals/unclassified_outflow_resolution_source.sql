-- Held P34 source preparation. Posting branches and runtime admission remain closed.
RESET ROLE;
DO $base$ BEGIN
 IF(SELECT count(*) FROM supabase_migrations.schema_migrations)<>167 OR to_regclass('crest.unclassified_outflow_resolutions') IS NOT NULL OR NOT EXISTS(SELECT FROM pg_proc WHERE oid='crest_private.verify_unclassified_outflow_history(uuid,uuid)'::regprocedure AND proowner='crest_finance_integrity_owner'::regrole AND NOT prosecdef AND encode(sha256(convert_to(prosrc,'UTF8')),'hex')='7f5b96024d30e3e2d5b342960dc527ab31c3b209ae979039c0e300e18e907acf') THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='UNCLASSIFIED_RESOLUTION_SOURCE_BASE_REQUIRED';END IF;
END $base$;
SET LOCAL ROLE crest_schema_owner;
CREATE TABLE crest.unclassified_outflow_resolutions (
 id uuid PRIMARY KEY,
 business_id uuid NOT NULL,
 item_id uuid NOT NULL,
 event_id uuid NOT NULL,
 component_sequence integer NOT NULL CHECK(component_sequence>0),
 action text NOT NULL CHECK(action IN('classify','reverse')),
 cause text NOT NULL CHECK(cause IN('ordinary_expense','fixed_asset','prepaid','owner_distribution','payable_settlement','debt_principal','tax_payable_settlement','transfer_dispatch','bank_error_return')),
 cents bigint NOT NULL CHECK(cents>0),
 economic_on date NOT NULL CHECK(economic_on BETWEEN DATE '0001-01-01' AND DATE '9999-12-31'),
 reverses_id uuid,
 original_source_sha256 text,
 source_sha256 text NOT NULL CHECK(source_sha256~'^[a-f0-9]{64}$'),
 external_evidence_id uuid,
 money_movement_id uuid,
 operation_id uuid NOT NULL,
 created_by uuid NOT NULL,
 created_at timestamptz NOT NULL DEFAULT clock_timestamp() CHECK(isfinite(created_at)),
 UNIQUE(business_id,id),
 UNIQUE(business_id,item_id,id,source_sha256),
 UNIQUE(business_id,event_id,component_sequence),
 CHECK((action='classify' AND reverses_id IS NULL AND original_source_sha256 IS NULL) OR(action='reverse' AND reverses_id IS NOT NULL AND reverses_id<>id AND original_source_sha256 IS NOT NULL AND original_source_sha256~'^[a-f0-9]{64}$')),
 CHECK((cause='bank_error_return' AND external_evidence_id IS NOT NULL AND money_movement_id IS NOT NULL) OR(cause<>'bank_error_return' AND external_evidence_id IS NULL AND money_movement_id IS NULL)),
 FOREIGN KEY(business_id,item_id) REFERENCES crest.unclassified_money_items(business_id,id),
 FOREIGN KEY(business_id,event_id) REFERENCES crest.financial_events(business_id,id) DEFERRABLE INITIALLY DEFERRED,
 FOREIGN KEY(business_id,item_id,reverses_id,original_source_sha256) REFERENCES crest.unclassified_outflow_resolutions(business_id,item_id,id,source_sha256) DEFERRABLE INITIALLY DEFERRED,
 FOREIGN KEY(business_id,external_evidence_id) REFERENCES crest.external_money_evidence(business_id,id) DEFERRABLE INITIALLY DEFERRED,
 FOREIGN KEY(business_id,money_movement_id) REFERENCES crest.money_movements(business_id,id) DEFERRABLE INITIALLY DEFERRED,
 FOREIGN KEY(business_id,operation_id,created_by) REFERENCES crest_private.operations(business_id,operation_id,actor_id)
);
CREATE INDEX unclassified_resolution_item_history ON crest.unclassified_outflow_resolutions(business_id,item_id,event_id,component_sequence);
ALTER TABLE crest.unclassified_outflow_resolutions ENABLE ROW LEVEL SECURITY;
ALTER TABLE crest.unclassified_outflow_resolutions FORCE ROW LEVEL SECURITY;
REVOKE ALL ON crest.unclassified_outflow_resolutions FROM PUBLIC;
GRANT SELECT ON crest.unclassified_outflow_resolutions TO crest_finance_integrity_owner;
CREATE POLICY unclassified_resolution_integrity ON crest.unclassified_outflow_resolutions FOR SELECT TO crest_finance_integrity_owner USING(true);
CREATE TRIGGER retained_update BEFORE UPDATE ON crest.unclassified_outflow_resolutions FOR EACH ROW EXECUTE FUNCTION crest_private.reject_command_history_removal();
CREATE TRIGGER retained_delete BEFORE DELETE ON crest.unclassified_outflow_resolutions FOR EACH ROW EXECUTE FUNCTION crest_private.reject_command_history_removal();
CREATE TRIGGER retained_truncate BEFORE TRUNCATE ON crest.unclassified_outflow_resolutions FOR EACH STATEMENT EXECUTE FUNCTION crest_private.reject_command_history_removal();
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.unclassified_outflow_resolution_preparation(business uuid,item uuid,epoch uuid,as_of_on date)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on SET timezone='UTC' SET datestyle='ISO, YMD' AS $source$
DECLARE i crest.unclassified_money_items;e crest.financial_events;g crest.atomic_finance_groups;body jsonb;
BEGIN
 IF business IS NULL OR item IS NULL OR epoch IS NULL OR business IS DISTINCT FROM nullif(current_setting('crest.business_id',true),'')::uuid OR as_of_on IS NULL OR as_of_on NOT BETWEEN DATE '0001-01-01' AND DATE '9999-12-31' THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='UNCLASSIFIED_RESOLUTION_SOURCE_SCOPE_REQUIRED';END IF;
 SELECT * INTO i FROM crest.unclassified_money_items WHERE(business_id,id)=(business,item) AND kind='outflow';
 IF i.id IS NULL THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='UNCLASSIFIED_RESOLUTION_SOURCE_SCOPE_REQUIRED';END IF;
 SELECT * INTO STRICT e FROM crest.financial_events WHERE(business_id,id)=(business,i.event_id);SELECT * INTO STRICT g FROM crest.atomic_finance_groups WHERE(business_id,id)=(business,e.group_id);
 PERFORM crest_private.verify_unclassified_outflow_history(business,e.id);
 IF i.actual_on>as_of_on THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_RESOLUTION_SOURCE_DATE_REQUIRED';END IF;
 -- There is no typed P34 posting/proof family installed yet. Never project
 -- unsupported records as valid classifications or silently omit them.
 IF EXISTS(SELECT FROM crest.unclassified_outflow_resolutions r WHERE(r.business_id,r.item_id)=(business,item)) THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='UNCLASSIFIED_RESOLUTION_POSTING_NOT_IMPLEMENTED';END IF;
 body:=jsonb_build_object('profile','crest.unclassified-outflow-resolution-preparation.v1','recoveryEpoch',epoch,'binding',jsonb_build_object('businessId',business,'itemId',item,'originalCents',i.cents::text,'actualOn',to_char(i.actual_on,'YYYY-MM-DD'),'groupSequence',g.commit_sequence::text,'asOfOn',to_char(as_of_on,'YYYY-MM-DD')),'entries','[]'::jsonb,'knownEmptyResolutionHistory',true,'typedResolutionPostingSupported',false,'postingAuthorized',false,'cleanCloseEligible',false);
 RETURN body||jsonb_build_object('sourceSha256',encode(sha256(convert_to(body::text,'UTF8')),'hex'));
END $source$;
REVOKE ALL ON FUNCTION crest_private.unclassified_outflow_resolution_preparation(uuid,uuid,uuid,date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.unclassified_outflow_resolution_preparation(uuid,uuid,uuid,date) TO crest_finance_account_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.read_fictional_unclassified_outflow_resolution_preparation(credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,epoch uuid,item uuid)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $read$
DECLARE auth jsonb;body jsonb;
BEGIN
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',false);auth:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id','',true);
 PERFORM f.id FROM crest_private.finance_controls f WHERE f.business_id=business FOR UPDATE;IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_NOT_READY';END IF;
 body:=crest_private.unclassified_outflow_resolution_preparation(business,item,epoch,(clock_timestamp() AT TIME ZONE(auth->>'timezone'))::date);
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',false);RETURN body;
END $read$;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_unclassified_outflow_resolution_preparation(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
