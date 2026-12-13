-- Even a privileged insert cannot attach an extra selection to an
-- already acknowledged leg. The committed result and audit bind every
-- item in sequence. The full posting verifier checks custody and amount.
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.guard_deposit_item182()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $sql$
DECLARE selected jsonb;
BEGIN
 SELECT o.result->'checkItems'->(NEW.sequence-1) INTO selected
   FROM crest.business_transfer_legs l JOIN crest_private.operations o
   ON (o.business_id,o.operation_id,o.actor_id)=(l.business_id,l.operation_id,l.created_by)
   WHERE (l.business_id,l.id)=(NEW.business_id,NEW.leg_id)
     AND o.command_type='finance.business_transfer.record' AND o.state='committed'
     AND o.result->>'legId'=NEW.leg_id::text;
 IF selected IS DISTINCT FROM jsonb_build_object(
     'source',CASE WHEN NEW.payment_id IS NULL THEN 'opening' ELSE 'receipt' END,
     'id',coalesce(NEW.payment_id,NEW.opening_component_id))
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CHECK_RECEIPT_SELECTION_REQUIRED';END IF;
 RETURN NULL;
END $sql$;
REVOKE ALL ON FUNCTION crest_private.guard_deposit_item182() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.guard_deposit_item182() TO crest_schema_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
SET LOCAL ROLE crest_schema_owner;
CREATE CONSTRAINT TRIGGER deposit_item_receipt AFTER INSERT ON crest.deposit_check_items
 DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION crest_private.guard_deposit_item182();
RESET ROLE;
