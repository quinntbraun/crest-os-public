-- HELD ACCOUNTING26.3a / DATABASE7.6. First shared contribution-capacity ledger.
-- Capital returns retain their original settlement/consumption sources. These
-- derived movement rows are not additional money, journals or contributions.
-- Conversion/restoration kinds and writers remain CLOSED pending typed posting.
-- This proposal expands the held cohort. Its previous export/recovery profiles
-- must refuse it until explicit complete coverage/catalog adoption.
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
CREATE TABLE crest.owner_contribution_movements(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),business_id uuid NOT NULL,
 contribution_lot_id uuid NOT NULL,event_id uuid NOT NULL,owner_actor_id uuid NOT NULL,account_id uuid NOT NULL,
 kind text NOT NULL CHECK(kind='capital_return'),offset_cents bigint NOT NULL CHECK(offset_cents>=0),cents bigint NOT NULL CHECK(cents>0),
 source_consumption_id uuid NOT NULL,recorded_at timestamptz NOT NULL DEFAULT clock_timestamp() CHECK(isfinite(recorded_at)),
 UNIQUE(business_id,id),UNIQUE(business_id,source_consumption_id),CHECK(offset_cents::numeric+cents::numeric<=9223372036854775807),
 FOREIGN KEY(business_id,contribution_lot_id) REFERENCES crest.owner_contribution_lots(business_id,id),
 FOREIGN KEY(business_id,event_id) REFERENCES crest.financial_events(business_id,id),
 FOREIGN KEY(business_id,owner_actor_id) REFERENCES crest.memberships(business_id,actor_id),
 FOREIGN KEY(business_id,account_id) REFERENCES crest.accounts(business_id,id),
 FOREIGN KEY(business_id,source_consumption_id) REFERENCES crest.owner_contribution_consumptions(business_id,id));
CREATE INDEX owner_contribution_movement_ranges ON crest.owner_contribution_movements(business_id,contribution_lot_id,offset_cents);
ALTER TABLE crest.owner_contribution_movements ENABLE ROW LEVEL SECURITY;
ALTER TABLE crest.owner_contribution_movements FORCE ROW LEVEL SECURITY;
CREATE TRIGGER owner_contribution_movement_retained BEFORE UPDATE OR DELETE OR TRUNCATE ON crest.owner_contribution_movements FOR EACH STATEMENT EXECUTE FUNCTION crest_private.reject_command_history_removal();
GRANT SELECT ON crest.owner_contribution_movements TO crest_finance_integrity_owner;
CREATE POLICY contribution_movement_integrity_read ON crest.owner_contribution_movements FOR SELECT TO crest_finance_integrity_owner USING(true);
GRANT SELECT,INSERT ON crest.owner_contribution_movements TO crest_finance_account_owner;
CREATE POLICY contribution_movement_owner_read ON crest.owner_contribution_movements FOR SELECT TO crest_finance_account_owner USING(business_id=nullif(current_setting('crest.business_id',true),'')::uuid);
CREATE POLICY contribution_movement_owner_append ON crest.owner_contribution_movements FOR INSERT TO crest_finance_account_owner WITH CHECK(
 business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND EXISTS(
 SELECT FROM crest_private.operations o WHERE o.business_id=owner_contribution_movements.business_id
 AND o.operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid
 AND o.actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid
 AND o.command_type='finance.owner.capital_return' AND o.state='pending'));
GRANT CREATE ON SCHEMA crest_private TO crest_finance_account_owner,crest_finance_integrity_owner;
RESET ROLE;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_private.record_owner_contribution_return_movement() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $record$
BEGIN
 INSERT INTO crest.owner_contribution_movements(business_id,contribution_lot_id,event_id,owner_actor_id,account_id,kind,offset_cents,cents,source_consumption_id)
 SELECT NEW.business_id,NEW.contribution_lot_id,e.id,s.owner_actor_id,s.account_id,'capital_return',NEW.offset_cents,NEW.cents,NEW.id
 FROM crest.owner_settlements s
 JOIN crest.financial_events e ON(e.business_id,e.owner_settlement_id)=(s.business_id,s.id)
 WHERE(s.business_id,s.id)=(NEW.business_id,NEW.settlement_id) AND s.kind='capital_return';
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_CONTRIBUTION_MOVEMENT_SOURCE_REQUIRED';END IF;
 RETURN NULL;
END $record$;
REVOKE ALL ON FUNCTION crest_private.record_owner_contribution_return_movement() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.record_owner_contribution_return_movement() TO crest_schema_owner;
RESET ROLE;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.verify_owner_contribution_movements(business uuid) RETURNS void
LANGUAGE plpgsql SET search_path=pg_catalog,pg_temp SET row_security=on AS $verify$
BEGIN
 IF EXISTS(SELECT FROM crest.owner_contribution_movements m
 LEFT JOIN crest.owner_contribution_consumptions x ON(x.business_id,x.id)=(m.business_id,m.source_consumption_id)
 LEFT JOIN crest.owner_settlements s ON(s.business_id,s.id)=(x.business_id,x.settlement_id)
 LEFT JOIN crest.financial_events e ON(e.business_id,e.owner_settlement_id)=(s.business_id,s.id)
 LEFT JOIN crest.atomic_finance_groups g ON(g.business_id,g.id)=(e.business_id,e.group_id)
 LEFT JOIN crest.owner_contribution_lots origin ON(origin.business_id,origin.id)=(m.business_id,m.contribution_lot_id)
 LEFT JOIN crest.financial_events oe ON(oe.business_id,oe.id)=(origin.business_id,origin.event_id)
 LEFT JOIN crest.atomic_finance_groups og ON(og.business_id,og.id)=(oe.business_id,oe.group_id)
 WHERE m.business_id=business AND(x.id IS NULL OR s.id IS NULL OR e.id IS NULL OR origin.id IS NULL OR oe.id IS NULL OR g.id IS NULL OR og.id IS NULL
 OR(m.contribution_lot_id,m.event_id,m.owner_actor_id,m.account_id,m.kind,m.offset_cents,m.cents)
 IS DISTINCT FROM(x.contribution_lot_id,e.id,s.owner_actor_id,s.account_id,'capital_return'::text,x.offset_cents,x.cents)
 OR(s.kind,e.template,e.template_version) IS DISTINCT FROM('capital_return'::text,'P21'::text,2)
 OR(origin.owner_actor_id,origin.account_id) IS DISTINCT FROM(m.owner_actor_id,m.account_id)
 OR m.offset_cents::numeric+m.cents::numeric>origin.cents
 OR(oe.effective_on,og.commit_sequence,oe.event_sequence)>=(e.effective_on,g.commit_sequence,e.event_sequence)))
 OR EXISTS(SELECT FROM crest.owner_contribution_consumptions x LEFT JOIN crest.owner_contribution_movements m ON(m.business_id,m.source_consumption_id)=(x.business_id,x.id) WHERE x.business_id=business AND m.id IS NULL)
 OR EXISTS(SELECT FROM crest.owner_contribution_movements a JOIN crest.owner_contribution_movements b ON b.business_id=a.business_id AND b.contribution_lot_id=a.contribution_lot_id AND b.id<>a.id
 WHERE a.business_id=business AND a.offset_cents::numeric<b.offset_cents::numeric+b.cents AND b.offset_cents::numeric<a.offset_cents::numeric+a.cents)
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_CONTRIBUTION_CAPACITY_REQUIRED';END IF;
END $verify$;
CREATE FUNCTION crest_private.check_owner_contribution_movement_row() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $row$
BEGIN PERFORM crest_private.verify_owner_contribution_movements(NEW.business_id);RETURN NULL;END $row$;
REVOKE ALL ON FUNCTION crest_private.verify_owner_contribution_movements(uuid),crest_private.check_owner_contribution_movement_row() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.check_owner_contribution_movement_row() TO crest_schema_owner;
-- This read-only migration helper exists only inside this transaction. It
-- exposes no generic writer and is dropped before the proposal commits.
CREATE FUNCTION crest_private.owner_contribution_movement_seed()
RETURNS TABLE(business_id uuid,contribution_lot_id uuid,event_id uuid,owner_actor_id uuid,account_id uuid,offset_cents bigint,cents bigint,source_consumption_id uuid)
LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $seed$
 SELECT x.business_id,x.contribution_lot_id,e.id,s.owner_actor_id,s.account_id,x.offset_cents,x.cents,x.id
 FROM crest.owner_contribution_consumptions x JOIN crest.owner_settlements s ON(s.business_id,s.id)=(x.business_id,x.settlement_id)
 JOIN crest.financial_events e ON(e.business_id,e.owner_settlement_id)=(s.business_id,s.id);
$seed$;
REVOKE ALL ON FUNCTION crest_private.owner_contribution_movement_seed() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.owner_contribution_movement_seed() TO crest_schema_owner;
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
CREATE TRIGGER record_owner_contribution_return AFTER INSERT ON crest.owner_contribution_consumptions FOR EACH ROW EXECUTE FUNCTION crest_private.record_owner_contribution_return_movement();
CREATE CONSTRAINT TRIGGER owner_contribution_movement_complete AFTER INSERT ON crest.owner_contribution_movements DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION crest_private.check_owner_contribution_movement_row();
-- A temporary migration-only policy materializes existing immutable return
-- sources. It is removed before commit; no application backfill capability.
CREATE POLICY contribution_movement_upgrade ON crest.owner_contribution_movements FOR INSERT TO crest_schema_owner WITH CHECK(true);
INSERT INTO crest.owner_contribution_movements(business_id,contribution_lot_id,event_id,owner_actor_id,account_id,kind,offset_cents,cents,source_consumption_id)
 SELECT business_id,contribution_lot_id,event_id,owner_actor_id,account_id,'capital_return',offset_cents,cents,source_consumption_id FROM crest_private.owner_contribution_movement_seed();
DROP POLICY contribution_movement_upgrade ON crest.owner_contribution_movements;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_account_owner,crest_finance_integrity_owner;
RESET ROLE;
SET LOCAL ROLE crest_finance_integrity_owner;
DROP FUNCTION crest_private.owner_contribution_movement_seed();
DO $coverage$ DECLARE business uuid;BEGIN
 FOR business IN SELECT DISTINCT business_id FROM crest.owner_contribution_consumptions LOOP PERFORM crest_private.verify_owner_contribution_movements(business);END LOOP;
END $coverage$;
RESET ROLE;
