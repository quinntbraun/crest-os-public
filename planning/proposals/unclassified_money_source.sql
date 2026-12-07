-- Held successor construction after the exact closing168 assembly on167.
-- Not registered, admitted, installable or a posting capability.
RESET ROLE;
DO $baseline$
BEGIN
 IF (SELECT count(*) FROM supabase_migrations.schema_migrations)<>167
 OR to_regclass('crest.accounting_period_closes') IS NULL
 OR to_regclass('crest.unclassified_money_items') IS NOT NULL
 OR (SELECT count(*) FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
     WHERE n.nspname='crest' AND c.relname IN('external_money_evidence','money_movements','funding_origins','financial_events','money_channel_versions','account_mapping_versions')
     AND c.relkind='r' AND c.relowner='crest_schema_owner'::regrole AND c.relrowsecurity AND c.relforcerowsecurity)<>6
 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='UNCLASSIFIED_MONEY_SOURCE_BASE_REQUIRED';END IF;
END $baseline$;
SET LOCAL ROLE crest_schema_owner;
CREATE TABLE crest.unclassified_money_items (
 id uuid PRIMARY KEY,
 business_id uuid NOT NULL REFERENCES crest.businesses(id),
 kind text NOT NULL CHECK(kind IN('outflow','inflow')),
 actual_on date NOT NULL CHECK(actual_on BETWEEN DATE '1900-01-01' AND DATE '9999-12-31'),
 cents bigint NOT NULL CHECK(cents>0),
 currency text NOT NULL CHECK(currency='USD'),
 channel_version_id uuid NOT NULL,
 clearing_mapping_id uuid NOT NULL,
 evidence_id uuid NOT NULL,
 event_id uuid NOT NULL,
 money_movement_id uuid NOT NULL,
 funding_origin_id uuid,
 evidence_reference text NOT NULL CHECK(char_length(evidence_reference) BETWEEN 1 AND 200 AND evidence_reference=btrim(evidence_reference) AND evidence_reference!~'[[:cntrl:]]'),
 evidence_sha256 text NOT NULL CHECK(evidence_sha256~'^[a-f0-9]{64}$'),
 approved_by uuid NOT NULL,
 approval_reference text NOT NULL CHECK(char_length(approval_reference) BETWEEN 1 AND 200 AND approval_reference=btrim(approval_reference) AND approval_reference!~'[[:cntrl:]]'),
 approval_sha256 text NOT NULL CHECK(approval_sha256~'^[a-f0-9]{64}$'),
 resolution_task_id uuid NOT NULL,
 resolution_assigned_actor_id uuid NOT NULL,
 resolution_due_on date NOT NULL CHECK(resolution_due_on BETWEEN DATE '1900-01-01' AND DATE '9999-12-31'),
 resolution_reason text NOT NULL CHECK(char_length(resolution_reason) BETWEEN 1 AND 1000 AND resolution_reason=btrim(resolution_reason) AND resolution_reason!~'[[:cntrl:]]'),
 reason text NOT NULL CHECK(char_length(reason) BETWEEN 1 AND 1000 AND reason=btrim(reason) AND reason!~'[[:cntrl:]]'),
 operation_id uuid NOT NULL,
 created_by uuid NOT NULL,
 created_at timestamptz NOT NULL DEFAULT clock_timestamp() CHECK(isfinite(created_at)),
 UNIQUE(business_id,id),
 UNIQUE(business_id,operation_id),
 UNIQUE(business_id,evidence_id),
 UNIQUE(business_id,event_id),
 UNIQUE(business_id,money_movement_id),
 UNIQUE(business_id,funding_origin_id),
 UNIQUE(business_id,resolution_task_id),
 CHECK((kind='inflow')=(funding_origin_id IS NOT NULL)),
 CHECK(approved_by=created_by AND resolution_assigned_actor_id=created_by),
 FOREIGN KEY(business_id,channel_version_id) REFERENCES crest.money_channel_versions(business_id,id),
 FOREIGN KEY(business_id,clearing_mapping_id) REFERENCES crest.account_mapping_versions(business_id,id),
 FOREIGN KEY(business_id,evidence_id) REFERENCES crest.external_money_evidence(business_id,id) DEFERRABLE INITIALLY DEFERRED,
 FOREIGN KEY(business_id,event_id) REFERENCES crest.financial_events(business_id,id) DEFERRABLE INITIALLY DEFERRED,
 FOREIGN KEY(business_id,money_movement_id) REFERENCES crest.money_movements(business_id,id) DEFERRABLE INITIALLY DEFERRED,
 FOREIGN KEY(business_id,funding_origin_id) REFERENCES crest.funding_origins(business_id,id) DEFERRABLE INITIALLY DEFERRED,
 FOREIGN KEY(business_id,operation_id,created_by) REFERENCES crest_private.operations(business_id,operation_id,actor_id)
);
CREATE INDEX unclassified_money_item_date ON crest.unclassified_money_items(business_id,actual_on,id);
CREATE INDEX unclassified_money_task_due ON crest.unclassified_money_items(business_id,resolution_due_on,id);
ALTER TABLE crest.unclassified_money_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE crest.unclassified_money_items FORCE ROW LEVEL SECURITY;
REVOKE ALL ON crest.unclassified_money_items FROM PUBLIC;
CREATE TRIGGER retained_update BEFORE UPDATE ON crest.unclassified_money_items FOR EACH ROW EXECUTE FUNCTION crest_private.reject_command_history_removal();
CREATE TRIGGER retained_delete BEFORE DELETE ON crest.unclassified_money_items FOR EACH ROW EXECUTE FUNCTION crest_private.reject_command_history_removal();
CREATE TRIGGER retained_truncate BEFORE TRUNCATE ON crest.unclassified_money_items FOR EACH STATEMENT EXECUTE FUNCTION crest_private.reject_command_history_removal();
-- No runtime or command INSERT grant/policy until independent posting proof,
-- original-save recovery and complete source/recovery adoption are supplied.
GRANT SELECT ON crest.unclassified_money_items TO crest_finance_integrity_owner;
CREATE POLICY unclassified_money_integrity ON crest.unclassified_money_items FOR SELECT TO crest_finance_integrity_owner USING(true);
RESET ROLE;
