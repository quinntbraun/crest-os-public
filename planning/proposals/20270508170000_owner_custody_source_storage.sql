-- HELD owner-custody source storage, not yet in any registered migration/profile.
-- Normal apps/export/backup roles receive no access until complete source adoption.
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
CREATE TABLE crest.owner_custody_movements(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),business_id uuid NOT NULL,
 event_id uuid NOT NULL,channel_id uuid NOT NULL,channel_version_id uuid NOT NULL,
 account_id uuid NOT NULL,owner_actor_id uuid NOT NULL,
 direction text NOT NULL CHECK(direction IN('increase','decrease')),
 cause text NOT NULL CHECK(cause IN('opening','receipt','contribution','transfer','supplier_refund','refund_return','collection_recovery','cost','fee','customer_refund','tip_refund','collection_failure','distribution','owner_reimbursement','correction')),
 flow text NOT NULL CHECK(flow IN('opening','external','noncash_designation')),
 cents bigint NOT NULL CHECK(cents>0),opening_component_id uuid,
 recorded_at timestamptz NOT NULL DEFAULT clock_timestamp() CHECK(isfinite(recorded_at)),
 UNIQUE(business_id,id),UNIQUE(business_id,event_id,channel_id),UNIQUE(business_id,opening_component_id),
 FOREIGN KEY(business_id,event_id) REFERENCES crest.financial_events(business_id,id),
 FOREIGN KEY(business_id,channel_version_id) REFERENCES crest.money_channel_versions(business_id,id),
 FOREIGN KEY(business_id,account_id) REFERENCES crest.accounts(business_id,id),
 FOREIGN KEY(business_id,owner_actor_id) REFERENCES crest.memberships(business_id,actor_id),
 FOREIGN KEY(business_id,opening_component_id) REFERENCES crest.opening_posted_components(business_id,id),
 CHECK((cause='opening')=(opening_component_id IS NOT NULL)),CHECK((flow='opening')=(cause='opening')),
 CHECK(cause<>'opening' OR direction='increase'),
 CHECK(flow<>'noncash_designation' OR cause IN('contribution','distribution','owner_reimbursement')),
 CHECK(cause NOT IN('receipt','contribution','supplier_refund','refund_return','collection_recovery') OR direction='increase'),
 CHECK(cause NOT IN('cost','fee','customer_refund','tip_refund','collection_failure','distribution','owner_reimbursement') OR direction='decrease')
);
CREATE TABLE crest.owner_custody_lots(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),business_id uuid NOT NULL,movement_id uuid NOT NULL,
 cents bigint NOT NULL CHECK(cents>0),recorded_at timestamptz NOT NULL DEFAULT clock_timestamp() CHECK(isfinite(recorded_at)),
 UNIQUE(business_id,id),FOREIGN KEY(business_id,movement_id) REFERENCES crest.owner_custody_movements(business_id,id)
);
CREATE TABLE crest.owner_custody_consumptions(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),business_id uuid NOT NULL,movement_id uuid NOT NULL,lot_id uuid NOT NULL,
 offset_cents bigint NOT NULL CHECK(offset_cents>=0),cents bigint NOT NULL CHECK(cents>0),
 recorded_at timestamptz NOT NULL DEFAULT clock_timestamp() CHECK(isfinite(recorded_at)),
 UNIQUE(business_id,id),FOREIGN KEY(business_id,movement_id) REFERENCES crest.owner_custody_movements(business_id,id),
 FOREIGN KEY(business_id,lot_id) REFERENCES crest.owner_custody_lots(business_id,id),
 CHECK(offset_cents::numeric+cents::numeric<=9223372036854775807)
);
CREATE INDEX owner_custody_lot_ranges ON crest.owner_custody_consumptions(business_id,lot_id,offset_cents);
DO $tables$ DECLARE relation text;BEGIN
 FOREACH relation IN ARRAY ARRAY['owner_custody_movements','owner_custody_lots','owner_custody_consumptions'] LOOP
  EXECUTE format('ALTER TABLE crest.%I ENABLE ROW LEVEL SECURITY',relation);
  EXECUTE format('ALTER TABLE crest.%I FORCE ROW LEVEL SECURITY',relation);
  EXECUTE format('CREATE POLICY custody_source_read ON crest.%I FOR SELECT TO crest_finance_integrity_owner USING(true)',relation);
  EXECUTE format('GRANT SELECT ON crest.%I TO crest_finance_integrity_owner',relation);
  EXECUTE format('CREATE TRIGGER %I BEFORE UPDATE OR DELETE OR TRUNCATE ON crest.%I FOR EACH STATEMENT EXECUTE FUNCTION crest_private.reject_command_history_removal()',relation||'_retained',relation);
 END LOOP;
END $tables$;
-- Only the source-derived opening hook may append. Ordinary custody posting and
-- selected outflow commands require their own complete source/cohort integration.
CREATE POLICY custody_opening_append ON crest.owner_custody_movements FOR INSERT TO crest_finance_integrity_owner WITH CHECK(
 cause='opening' AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND EXISTS(
 SELECT FROM crest.financial_events e JOIN crest.atomic_finance_groups g ON g.business_id=e.business_id AND g.id=e.group_id
 JOIN crest_private.operations o ON o.business_id=g.business_id AND o.operation_id=g.operation_id
 WHERE e.business_id=owner_custody_movements.business_id AND e.id=owner_custody_movements.event_id AND e.template='P27'
 AND o.command_type='finance.opening.post' AND o.state='pending' AND o.operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid));
CREATE POLICY custody_opening_lot_append ON crest.owner_custody_lots FOR INSERT TO crest_finance_integrity_owner WITH CHECK(
 business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND EXISTS(SELECT FROM crest.owner_custody_movements m
 JOIN crest.financial_events e ON e.business_id=m.business_id AND e.id=m.event_id JOIN crest.atomic_finance_groups g ON g.business_id=e.business_id AND g.id=e.group_id
 JOIN crest_private.operations o ON o.business_id=g.business_id AND o.operation_id=g.operation_id
 WHERE m.business_id=owner_custody_lots.business_id AND m.id=owner_custody_lots.movement_id AND m.cause='opening'
 AND o.command_type='finance.opening.post' AND o.state='pending' AND o.operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid));
GRANT INSERT ON crest.owner_custody_movements,crest.owner_custody_lots TO crest_finance_integrity_owner;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
RESET ROLE;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.capture_owner_custody_opening() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $opening$
DECLARE channel crest.money_channel_versions;cutover crest.opening_cutovers;movement uuid;
BEGIN
 IF NEW.source_kind<>'owner_custody' THEN RETURN NEW;END IF;
 SELECT * INTO cutover FROM crest.opening_cutovers c WHERE c.business_id=NEW.business_id AND c.id=NEW.cutover_id;
 SELECT * INTO channel FROM crest.money_channel_versions v WHERE v.business_id=NEW.business_id AND v.channel_id=(NEW.basis->'source'->'detail'->>'channelId')::uuid
 AND v.version=(NEW.basis->'source'->'detail'->>'channelVersion')::bigint;
 IF channel.id IS NULL OR channel.account_id<>NEW.account_id OR channel.owner_actor_id::text IS DISTINCT FROM NEW.basis->'source'->'detail'->>'ownerId'
 OR channel.ownership_scope<>'mixed_personal' OR NOT channel.active OR channel.effective_from>cutover.cutover_on
 OR NEW.debit_cents<=0 OR NEW.credit_cents<>0 OR NEW.basis->'source'->'detail'->>'scope' IS DISTINCT FROM 'business_only'
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CUSTODY_OPENING_SOURCE_REQUIRED';END IF;
 INSERT INTO crest.owner_custody_movements(business_id,event_id,channel_id,channel_version_id,account_id,owner_actor_id,direction,cause,flow,cents,opening_component_id)
 VALUES(NEW.business_id,cutover.event_id,channel.channel_id,channel.id,NEW.account_id,channel.owner_actor_id,'increase','opening','opening',NEW.debit_cents,NEW.id) RETURNING id INTO movement;
 INSERT INTO crest.owner_custody_lots(business_id,movement_id,cents) VALUES(NEW.business_id,movement,NEW.debit_cents);
 RETURN NEW;
END $opening$;
CREATE FUNCTION crest_private.verify_owner_custody_sources(business uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $verify$
BEGIN
 -- This held slice supports actual P27 sources only. It cannot accept a supplied
 -- journal amount or a non-opening custody posting before its typed writer exists.
 IF EXISTS(SELECT FROM crest.owner_custody_movements m JOIN crest.financial_events e ON e.business_id=m.business_id AND e.id=m.event_id
  JOIN crest.money_channel_versions v ON v.business_id=m.business_id AND v.id=m.channel_version_id JOIN crest.accounts a ON a.business_id=m.business_id AND a.id=m.account_id
  LEFT JOIN crest.opening_posted_components c ON c.business_id=m.business_id AND c.id=m.opening_component_id
  LEFT JOIN crest.opening_cutovers o ON o.business_id=c.business_id AND o.id=c.cutover_id
  WHERE m.business_id=business AND(m.cause<>'opening' OR m.flow<>'opening' OR m.direction<>'increase' OR e.template<>'P27' OR c.id IS NULL OR c.source_kind<>'owner_custody'
   OR o.event_id IS DISTINCT FROM e.id OR c.account_id<>m.account_id OR c.debit_cents<>m.cents OR c.credit_cents<>0 OR v.channel_id<>m.channel_id OR v.account_id<>m.account_id OR v.owner_actor_id<>m.owner_actor_id
   OR m.channel_id::text IS DISTINCT FROM c.basis->'source'->'detail'->>'channelId' OR v.version::text IS DISTINCT FROM c.basis->'source'->'detail'->>'channelVersion'
   OR m.owner_actor_id::text IS DISTINCT FROM c.basis->'source'->'detail'->>'ownerId' OR c.basis->'source'->'detail'->>'scope' IS DISTINCT FROM 'business_only'
   OR NOT v.active OR v.effective_from>e.effective_on OR o.cutover_on IS DISTINCT FROM e.effective_on
   OR v.ownership_scope<>'mixed_personal' OR a.control_kind IS DISTINCT FROM 'owner_custody' OR a.account_type<>'asset' OR a.normal_side<>'debit' OR a.report_role<>'owner_custody'))
 OR EXISTS(SELECT FROM crest.owner_custody_movements m WHERE m.business_id=business AND(
  (SELECT coalesce(sum(l.cents::numeric),0) FROM crest.owner_custody_lots l WHERE l.business_id=m.business_id AND l.movement_id=m.id)<>m.cents::numeric
  OR EXISTS(SELECT FROM crest.owner_custody_consumptions c WHERE c.business_id=m.business_id AND c.movement_id=m.id)
  OR (SELECT coalesce(sum(j.debit_cents::numeric-j.credit_cents::numeric),0) FROM crest.journal_lines j JOIN crest.journal_entries entry ON entry.business_id=j.business_id AND entry.id=j.entry_id
   WHERE entry.business_id=m.business_id AND entry.event_id=m.event_id AND j.account_id=m.account_id)<>m.cents::numeric))
 OR EXISTS(SELECT FROM crest.owner_custody_consumptions c WHERE c.business_id=business)
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CUSTODY_SOURCE_CONSERVATION_REQUIRED';END IF;
 -- Every owner-custody component from an opening captured by this hook must have
 -- its exact lot; no arbitrary seed or extra negative custody is admitted.
 IF EXISTS(SELECT FROM crest.opening_posted_components c
 WHERE c.business_id=business AND c.source_kind='owner_custody' AND NOT EXISTS(SELECT FROM crest.owner_custody_movements m WHERE m.business_id=c.business_id AND m.opening_component_id=c.id))
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CUSTODY_OPENING_INVENTORY_REQUIRED';END IF;
END $verify$;
CREATE FUNCTION crest_private.check_owner_custody_source_row() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $row$
BEGIN PERFORM crest_private.verify_owner_custody_sources(NEW.business_id);RETURN NULL;END $row$;
REVOKE ALL ON FUNCTION crest_private.capture_owner_custody_opening(),crest_private.verify_owner_custody_sources(uuid),crest_private.check_owner_custody_source_row() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.capture_owner_custody_opening(),crest_private.check_owner_custody_source_row() TO crest_schema_owner;
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
CREATE TRIGGER owner_custody_opening_capture AFTER INSERT ON crest.opening_posted_components FOR EACH ROW WHEN(NEW.source_kind='owner_custody') EXECUTE FUNCTION crest_private.capture_owner_custody_opening();
CREATE CONSTRAINT TRIGGER owner_custody_movement_complete AFTER INSERT ON crest.owner_custody_movements DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION crest_private.check_owner_custody_source_row();
CREATE CONSTRAINT TRIGGER owner_custody_lot_complete AFTER INSERT ON crest.owner_custody_lots DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION crest_private.check_owner_custody_source_row();
CREATE CONSTRAINT TRIGGER owner_custody_consumption_complete AFTER INSERT ON crest.owner_custody_consumptions DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION crest_private.check_owner_custody_source_row();
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
RESET ROLE;
