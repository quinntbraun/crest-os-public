-- HELD shared custody range ledger needed for linked no-movement corrections.
-- This first version derives existing consumption only. Restoration and writers
-- remain closed until their complete source/journal/paired-capacity contract.
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
CREATE TABLE crest.owner_custody_range_movements(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),business_id uuid NOT NULL,
 lot_id uuid NOT NULL,movement_id uuid NOT NULL,event_id uuid NOT NULL,
 channel_id uuid NOT NULL,owner_actor_id uuid NOT NULL,account_id uuid NOT NULL,
 kind text NOT NULL CHECK(kind='consume'),offset_cents bigint NOT NULL CHECK(offset_cents>=0),cents bigint NOT NULL CHECK(cents>0),
 source_consumption_id uuid NOT NULL,recorded_at timestamptz NOT NULL DEFAULT clock_timestamp() CHECK(isfinite(recorded_at)),
 UNIQUE(business_id,id),UNIQUE(business_id,source_consumption_id),CHECK(offset_cents::numeric+cents::numeric<=9223372036854775807),
 FOREIGN KEY(business_id,lot_id) REFERENCES crest.owner_custody_lots(business_id,id),
 FOREIGN KEY(business_id,movement_id) REFERENCES crest.owner_custody_movements(business_id,id),
 FOREIGN KEY(business_id,event_id) REFERENCES crest.financial_events(business_id,id),
 FOREIGN KEY(business_id,owner_actor_id) REFERENCES crest.memberships(business_id,actor_id),
 FOREIGN KEY(business_id,account_id) REFERENCES crest.accounts(business_id,id),
 FOREIGN KEY(business_id,source_consumption_id) REFERENCES crest.owner_custody_consumptions(business_id,id));
CREATE INDEX owner_custody_range_available ON crest.owner_custody_range_movements(business_id,lot_id,offset_cents);
ALTER TABLE crest.owner_custody_range_movements ENABLE ROW LEVEL SECURITY;
ALTER TABLE crest.owner_custody_range_movements FORCE ROW LEVEL SECURITY;
CREATE TRIGGER owner_custody_range_retained BEFORE UPDATE OR DELETE OR TRUNCATE ON crest.owner_custody_range_movements FOR EACH STATEMENT EXECUTE FUNCTION crest_private.reject_command_history_removal();
GRANT SELECT,INSERT ON crest.owner_custody_range_movements TO crest_finance_integrity_owner;
CREATE POLICY custody_range_integrity_read ON crest.owner_custody_range_movements FOR SELECT TO crest_finance_integrity_owner USING(true);
CREATE POLICY custody_range_derived_insert ON crest.owner_custody_range_movements FOR INSERT TO crest_finance_integrity_owner WITH CHECK(kind='consume' AND EXISTS(
 SELECT FROM crest.owner_custody_consumptions x JOIN crest.owner_custody_movements m ON(m.business_id,m.id)=(x.business_id,x.movement_id)
 WHERE(x.business_id,x.id,x.lot_id,x.movement_id,x.offset_cents,x.cents,m.event_id,m.channel_id,m.owner_actor_id,m.account_id,m.direction)
 =(owner_custody_range_movements.business_id,owner_custody_range_movements.source_consumption_id,owner_custody_range_movements.lot_id,owner_custody_range_movements.movement_id,owner_custody_range_movements.offset_cents,owner_custody_range_movements.cents,owner_custody_range_movements.event_id,owner_custody_range_movements.channel_id,owner_custody_range_movements.owner_actor_id,owner_custody_range_movements.account_id,'decrease')));
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
RESET ROLE;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.record_owner_custody_range_use() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $record$
BEGIN
 INSERT INTO crest.owner_custody_range_movements(business_id,lot_id,movement_id,event_id,channel_id,owner_actor_id,account_id,kind,offset_cents,cents,source_consumption_id)
 SELECT NEW.business_id,NEW.lot_id,NEW.movement_id,m.event_id,m.channel_id,m.owner_actor_id,m.account_id,'consume',NEW.offset_cents,NEW.cents,NEW.id
 FROM crest.owner_custody_movements m WHERE(m.business_id,m.id,m.direction)=(NEW.business_id,NEW.movement_id,'decrease');
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_CUSTODY_RANGE_SOURCE_REQUIRED';END IF;
 RETURN NULL;
END $record$;
CREATE FUNCTION crest_private.verify_owner_custody_range_movements(business uuid) RETURNS void
LANGUAGE plpgsql SET search_path=pg_catalog,pg_temp SET row_security=on AS $verify$
BEGIN
 IF EXISTS(SELECT FROM crest.owner_custody_range_movements r
  LEFT JOIN crest.owner_custody_consumptions x ON(x.business_id,x.id)=(r.business_id,r.source_consumption_id)
  LEFT JOIN crest.owner_custody_movements m ON(m.business_id,m.id)=(x.business_id,x.movement_id)
  LEFT JOIN crest.owner_custody_lots l ON(l.business_id,l.id)=(r.business_id,r.lot_id)
  LEFT JOIN crest.owner_custody_movements incoming ON(incoming.business_id,incoming.id)=(l.business_id,l.movement_id)
  LEFT JOIN crest.financial_events ie ON(ie.business_id,ie.id)=(incoming.business_id,incoming.event_id)
  LEFT JOIN crest.atomic_finance_groups ig ON(ig.business_id,ig.id)=(ie.business_id,ie.group_id)
  LEFT JOIN crest.financial_events oe ON(oe.business_id,oe.id)=(m.business_id,m.event_id)
  LEFT JOIN crest.atomic_finance_groups og ON(og.business_id,og.id)=(oe.business_id,oe.group_id)
  WHERE r.business_id=business AND(x.id IS NULL OR m.id IS NULL OR l.id IS NULL OR incoming.id IS NULL OR ie.id IS NULL OR oe.id IS NULL OR ig.id IS NULL OR og.id IS NULL
   OR(r.lot_id,r.movement_id,r.event_id,r.channel_id,r.owner_actor_id,r.account_id,r.kind,r.offset_cents,r.cents)
    IS DISTINCT FROM(x.lot_id,x.movement_id,m.event_id,m.channel_id,m.owner_actor_id,m.account_id,'consume'::text,x.offset_cents,x.cents)
   OR m.direction<>'decrease' OR incoming.direction<>'increase'
   OR(incoming.channel_id,incoming.owner_actor_id,incoming.account_id) IS DISTINCT FROM(r.channel_id,r.owner_actor_id,r.account_id)
   OR r.offset_cents::numeric+r.cents::numeric>l.cents
   OR(ie.effective_on,CASE WHEN incoming.cause='opening' THEN 0 ELSE 1 END,ig.commit_sequence,ie.event_sequence)>=(oe.effective_on,1,og.commit_sequence,oe.event_sequence)))
 OR EXISTS(SELECT FROM crest.owner_custody_consumptions x LEFT JOIN crest.owner_custody_range_movements r ON(r.business_id,r.source_consumption_id)=(x.business_id,x.id) WHERE x.business_id=business AND r.id IS NULL)
 OR EXISTS(SELECT FROM crest.owner_custody_range_movements a JOIN crest.owner_custody_range_movements b ON(b.business_id,b.lot_id)=(a.business_id,a.lot_id) AND a.id<>b.id WHERE a.business_id=business AND a.offset_cents::numeric<b.offset_cents::numeric+b.cents AND b.offset_cents::numeric<a.offset_cents::numeric+a.cents)
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OWNER_CUSTODY_RANGE_CAPACITY_REQUIRED';END IF;
END $verify$;
CREATE FUNCTION crest_private.check_owner_custody_range_row() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $row$
BEGIN PERFORM crest_private.verify_owner_custody_range_movements(NEW.business_id);RETURN NULL;END $row$;
CREATE FUNCTION crest_private.owner_custody_range_seed()
RETURNS TABLE(business_id uuid,lot_id uuid,movement_id uuid,event_id uuid,channel_id uuid,owner_actor_id uuid,account_id uuid,offset_cents bigint,cents bigint,source_consumption_id uuid)
LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $seed$
 SELECT x.business_id,x.lot_id,x.movement_id,m.event_id,m.channel_id,m.owner_actor_id,m.account_id,x.offset_cents,x.cents,x.id
 FROM crest.owner_custody_consumptions x JOIN crest.owner_custody_movements m ON(m.business_id,m.id)=(x.business_id,x.movement_id);
$seed$;
REVOKE ALL ON FUNCTION crest_private.record_owner_custody_range_use(),crest_private.verify_owner_custody_range_movements(uuid),crest_private.check_owner_custody_range_row(),crest_private.owner_custody_range_seed() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.record_owner_custody_range_use(),crest_private.check_owner_custody_range_row(),crest_private.owner_custody_range_seed() TO crest_schema_owner;
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
CREATE TRIGGER record_owner_custody_range AFTER INSERT ON crest.owner_custody_consumptions FOR EACH ROW EXECUTE FUNCTION crest_private.record_owner_custody_range_use();
CREATE CONSTRAINT TRIGGER owner_custody_range_source_complete AFTER INSERT ON crest.owner_custody_consumptions DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION crest_private.check_owner_custody_range_row();
CREATE CONSTRAINT TRIGGER owner_custody_range_complete AFTER INSERT ON crest.owner_custody_range_movements DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION crest_private.check_owner_custody_range_row();
CREATE POLICY custody_range_upgrade ON crest.owner_custody_range_movements FOR INSERT TO crest_schema_owner WITH CHECK(true);
INSERT INTO crest.owner_custody_range_movements(business_id,lot_id,movement_id,event_id,channel_id,owner_actor_id,account_id,kind,offset_cents,cents,source_consumption_id)
 SELECT business_id,lot_id,movement_id,event_id,channel_id,owner_actor_id,account_id,'consume',offset_cents,cents,source_consumption_id FROM crest_private.owner_custody_range_seed();
DROP POLICY custody_range_upgrade ON crest.owner_custody_range_movements;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
RESET ROLE;
SET LOCAL ROLE crest_finance_integrity_owner;
DROP FUNCTION crest_private.owner_custody_range_seed();
DO $coverage$ DECLARE business uuid;BEGIN
 FOR business IN SELECT DISTINCT business_id FROM crest.owner_custody_consumptions LOOP PERFORM crest_private.verify_owner_custody_range_movements(business);END LOOP;
END $coverage$;
RESET ROLE;
