-- Corrective follow-up to registered151: derive missing lots from already posted
-- owner-custody opening components. No new journal/event, original-row update,
-- invented amount, runtime grant, or surviving migration write policy.
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
CREATE POLICY custody_existing_opening_migration ON crest.owner_custody_movements
FOR INSERT TO crest_finance_integrity_owner WITH CHECK(
 id=opening_component_id AND direction='increase' AND cause='opening' AND flow='opening'
 AND EXISTS(
  SELECT FROM crest.opening_posted_components c
  JOIN crest.opening_cutovers o ON(o.business_id,o.id)=(c.business_id,c.cutover_id)
  JOIN crest.money_channel_versions v ON v.business_id=c.business_id
   AND v.channel_id::text=c.basis->'source'->'detail'->>'channelId'
   AND v.version::text=c.basis->'source'->'detail'->>'channelVersion'
  JOIN crest.accounts a ON(a.business_id,a.id)=(c.business_id,c.account_id)
  WHERE(c.business_id,c.id,c.source_kind)=(owner_custody_movements.business_id,owner_custody_movements.opening_component_id,'owner_custody')
  AND(owner_custody_movements.event_id,owner_custody_movements.channel_id,owner_custody_movements.channel_version_id,
      owner_custody_movements.account_id,owner_custody_movements.owner_actor_id,owner_custody_movements.cents)
   =(o.event_id,v.channel_id,v.id,c.account_id,v.owner_actor_id,c.debit_cents)
  AND c.debit_cents>0 AND c.credit_cents=0 AND v.account_id=c.account_id
  AND v.owner_actor_id::text=c.basis->'source'->'detail'->>'ownerId'
  AND c.basis->'source'->'detail'->>'scope'='business_only'
  AND v.ownership_scope='mixed_personal' AND v.active AND v.effective_from<=o.cutover_on
  AND(a.account_type,a.normal_side,a.control_kind,a.report_role)=('asset','debit','owner_custody','owner_custody')
 ));
CREATE POLICY custody_existing_opening_lot_migration ON crest.owner_custody_lots
FOR INSERT TO crest_finance_integrity_owner WITH CHECK(
 id=movement_id AND EXISTS(SELECT FROM crest.owner_custody_movements m
  WHERE(m.business_id,m.id,m.opening_component_id,m.cents,m.cause,m.direction,m.flow)
   =(owner_custody_lots.business_id,owner_custody_lots.movement_id,owner_custody_lots.id,owner_custody_lots.cents,'opening','increase','opening')));
RESET ROLE;
SET LOCAL ROLE crest_finance_integrity_owner;
DO $verify$ DECLARE source record;BEGIN
 FOR source IN SELECT DISTINCT business_id,cutover_id FROM crest.opening_posted_components WHERE source_kind='owner_custody' LOOP
  PERFORM crest_private.verify_opening_posting(source.business_id,source.cutover_id);
 END LOOP;
END $verify$;
INSERT INTO crest.owner_custody_movements(id,business_id,event_id,channel_id,channel_version_id,account_id,owner_actor_id,direction,cause,flow,cents,opening_component_id)
 SELECT c.id,c.business_id,o.event_id,v.channel_id,v.id,c.account_id,v.owner_actor_id,'increase','opening','opening',c.debit_cents,c.id
 FROM crest.opening_posted_components c
 JOIN crest.opening_cutovers o ON(o.business_id,o.id)=(c.business_id,c.cutover_id)
 JOIN crest.money_channel_versions v ON v.business_id=c.business_id
  AND v.channel_id::text=c.basis->'source'->'detail'->>'channelId'
  AND v.version::text=c.basis->'source'->'detail'->>'channelVersion'
 WHERE c.source_kind='owner_custody' AND NOT EXISTS(
  SELECT FROM crest.owner_custody_movements m WHERE(m.business_id,m.opening_component_id)=(c.business_id,c.id));
INSERT INTO crest.owner_custody_lots(id,business_id,movement_id,cents)
 SELECT m.id,m.business_id,m.id,m.cents FROM crest.owner_custody_movements m
 WHERE m.cause='opening' AND m.id=m.opening_component_id AND NOT EXISTS(
  SELECT FROM crest.owner_custody_lots l WHERE(l.business_id,l.movement_id)=(m.business_id,m.id));
DO $verify$ DECLARE business uuid;BEGIN
 FOR business IN SELECT DISTINCT business_id FROM crest.opening_posted_components WHERE source_kind='owner_custody' LOOP
  PERFORM crest_private.verify_owner_custody_sources(business);
 END LOOP;
END $verify$;
-- Run the existing deferred source/capacity checks before removing migration-only
-- policies; no migration permission remains after this transaction commits.
SET CONSTRAINTS ALL IMMEDIATE;
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
DROP POLICY custody_existing_opening_migration ON crest.owner_custody_movements;
DROP POLICY custody_existing_opening_lot_migration ON crest.owner_custody_lots;
RESET ROLE;
