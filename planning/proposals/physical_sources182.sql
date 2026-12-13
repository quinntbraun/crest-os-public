-- Every selected paper instrument travels with one transfer leg. Replaying
-- deposits uses retained identities, not a guessed match on date or amount.
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
CREATE TABLE crest.deposit_check_items (
  business_id uuid NOT NULL REFERENCES crest.businesses(id),
  leg_id uuid NOT NULL,
  sequence integer NOT NULL CHECK(sequence>=1 AND sequence<=100),
  payment_id uuid,
  opening_component_id uuid,
  PRIMARY KEY(business_id,leg_id,sequence),
  UNIQUE(business_id,leg_id,payment_id),
  UNIQUE(business_id,leg_id,opening_component_id),
  FOREIGN KEY(business_id,leg_id) REFERENCES crest.business_transfer_legs(business_id,id),
  FOREIGN KEY(business_id,payment_id) REFERENCES crest.payments(business_id,id),
  FOREIGN KEY(business_id,opening_component_id) REFERENCES crest.opening_posted_components(business_id,id),
  CHECK(num_nonnulls(payment_id,opening_component_id)=1)
);
CREATE INDEX deposit_item_history ON crest.deposit_check_items(business_id,(coalesce(payment_id,opening_component_id)));
CREATE INDEX receipt_by_channel182 ON crest.payments(business_id,channel_version_id,actual_on,id);
CREATE INDEX opening_checks182 ON crest.opening_posted_components(business_id,id) WHERE source_kind='checks';
ALTER TABLE crest.deposit_check_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE crest.deposit_check_items FORCE ROW LEVEL SECURITY;
REVOKE ALL ON crest.deposit_check_items FROM PUBLIC;
CREATE TRIGGER retained_update BEFORE UPDATE ON crest.deposit_check_items FOR EACH ROW EXECUTE FUNCTION crest_private.reject_command_history_removal();
CREATE TRIGGER retained_delete BEFORE DELETE ON crest.deposit_check_items FOR EACH ROW EXECUTE FUNCTION crest_private.reject_command_history_removal();
CREATE TRIGGER retained_truncate BEFORE TRUNCATE ON crest.deposit_check_items FOR EACH STATEMENT EXECUTE FUNCTION crest_private.reject_command_history_removal();
GRANT SELECT,INSERT ON crest.deposit_check_items TO crest_finance_account_owner;
GRANT SELECT ON crest.deposit_check_items TO crest_finance_integrity_owner;
CREATE POLICY item_read ON crest.deposit_check_items FOR SELECT TO crest_finance_account_owner
 USING(business_id=nullif(current_setting('crest.business_id',true),'')::uuid);
CREATE POLICY item_integrity ON crest.deposit_check_items FOR SELECT TO crest_finance_integrity_owner USING(true);
CREATE POLICY item_append ON crest.deposit_check_items FOR INSERT TO crest_finance_account_owner
 WITH CHECK(business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND EXISTS(
   SELECT FROM crest.business_transfer_legs l WHERE l.business_id=deposit_check_items.business_id
   AND l.id=deposit_check_items.leg_id
   AND l.created_by=nullif(current_setting('crest.actor_id',true),'')::uuid
   AND l.operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid));
RESET ROLE;
