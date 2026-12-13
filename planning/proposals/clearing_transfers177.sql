-- Existing deposits received against dispatched transfers reduce the
-- in-transit amount once. The original dispatch principal never changes.
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
CREATE FUNCTION crest_private.clearing_arrivals177(tenant uuid,transfer uuid,as_of bigint) RETURNS numeric
LANGUAGE sql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on AS $sql$
  SELECT coalesce(sum(CASE d.action WHEN 'classify' THEN d.cents::numeric ELSE -d.cents::numeric END),0)
  FROM crest.clearing_decisions d JOIN crest.financial_events e ON (e.business_id,e.id)=(d.business_id,d.event_id)
  JOIN crest.atomic_finance_groups g ON (g.business_id,g.id)=(e.business_id,e.group_id)
  WHERE (d.business_id,d.cause,d.target_id)=(tenant,'transfer_arrival',transfer)
    AND (as_of IS NULL OR g.commit_sequence<=as_of)
$sql$;
CREATE FUNCTION crest_private.clearing_arrival_rows177(tenant uuid,transfer uuid)
RETURNS TABLE(sequence bigint,entry jsonb) LANGUAGE sql STABLE
SET search_path=pg_catalog,pg_temp SET row_security=on SET datestyle='ISO,YMD' AS $sql$
  SELECT g.commit_sequence,jsonb_build_object('id',d.id,'businessId',tenant,'transferId',transfer,
    'operationId',d.operation_id,'eventId',d.event_id,'groupSequence',g.commit_sequence::text,
    'kind',CASE d.action WHEN 'classify' THEN 'inflow_arrival' ELSE 'inflow_release' END,
    'effectiveOn',d.effective_on,'grossCents',d.cents::text,'netCents',NULL,'feeState',NULL,'feeCents',NULL,
    'originalSourceSha256',d.review->>'originalSourceSha256','sourceSha256',d.source_sha256,'moneyEvidence',NULL)
  FROM crest.clearing_decisions d JOIN crest.financial_events e ON (e.business_id,e.id)=(d.business_id,d.event_id)
  JOIN crest.atomic_finance_groups g ON (g.business_id,g.id)=(e.business_id,e.group_id)
  WHERE (d.business_id,d.cause,d.target_id)=(tenant,'transfer_arrival',transfer)
$sql$;
REVOKE ALL ON FUNCTION crest_private.clearing_arrivals177(uuid,uuid,bigint),crest_private.clearing_arrival_rows177(uuid,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.clearing_arrivals177(uuid,uuid,bigint),crest_private.clearing_arrival_rows177(uuid,uuid)
  TO crest_finance_integrity_owner,crest_finance_account_owner;
RESET ROLE;

-- The old purchase and dispatch correction paths must also see subsequent
-- identifications. Check every effective-date boundary, including a later
-- reversal whose released capacity is not yet eligible at the selected date.
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.guard_clearing_schedule177() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER
SET search_path=pg_catalog,pg_temp SET row_security=on AS $sql$
DECLARE cause_key text; target uuid; tenant uuid:=NEW.business_id;
BEGIN
  IF TG_TABLE_NAME='business_transfer_legs' THEN
    cause_key:='transfer_arrival';target:=NEW.transfer_id;
  ELSIF NEW.cause='transfer_dispatch' THEN
    cause_key:='transfer_arrival';
    SELECT d.transfer_id INTO STRICT target FROM crest.unclassified_transfer_dispatch_resolutions d
    WHERE (d.business_id,d.id)=(tenant,NEW.id);
  ELSE
    cause_key:='supplier_refund_cost';
    SELECT l.id INTO STRICT target FROM crest.unclassified_outflow_resolutions p
    JOIN crest.journal_entries j ON (j.business_id,j.event_id)=(p.business_id,p.event_id)
    JOIN crest.journal_lines l ON (l.business_id,l.entry_id)=(j.business_id,j.id) AND l.purpose='unclassified_expense_target'
    WHERE (p.business_id,p.id)=(tenant,NEW.reverses_id);
  END IF;
  IF EXISTS(SELECT FROM crest.clearing_decisions d WHERE (d.business_id,d.cause,d.target_id)=(tenant,cause_key,target))
    AND EXISTS(SELECT FROM crest_private.clearing_capacity177(tenant,DATE '1900-01-01',cause_key,target) x WHERE x.available<0)
  THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLEARING_SETTLED_PORTION_REQUIRED'; END IF;
  RETURN NULL;
END $sql$;
REVOKE ALL ON FUNCTION crest_private.guard_clearing_schedule177() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.guard_clearing_schedule177() TO crest_schema_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
SET LOCAL ROLE crest_schema_owner;
CREATE CONSTRAINT TRIGGER clearing_dispatch_controls AFTER INSERT ON crest.business_transfer_legs
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW WHEN (NEW.kind IN ('arrival','return'))
  EXECUTE FUNCTION crest_private.guard_clearing_schedule177();
CREATE CONSTRAINT TRIGGER clearing_cost_controls AFTER INSERT ON crest.unclassified_outflow_resolutions
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW WHEN (NEW.action='reverse' AND NEW.cause IN ('ordinary_expense','transfer_dispatch'))
  EXECUTE FUNCTION crest_private.guard_clearing_schedule177();
RESET ROLE;
