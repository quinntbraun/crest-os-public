-- Held ordinary P17/P18/P19 posting. Not a production activation grant.
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
CREATE FUNCTION crest_private.business_transfer_mapping(business uuid,purpose text,on_date date)
RETURNS uuid LANGUAGE sql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on AS $mapping$
 SELECT m.id FROM(SELECT v.* FROM crest.account_mapping_versions v WHERE v.business_id=business AND v.purpose=$2
  AND v.effective_from<=on_date ORDER BY v.effective_from DESC LIMIT 1)m
 JOIN crest.accounts a ON(a.business_id,a.id)=(m.business_id,m.account_id)
 WHERE $2 IN('transfer_transit','fee') AND crest_private.fixed_finance_mapping_matches($2,a)
 AND(SELECT v.active FROM crest.account_versions v WHERE(v.business_id,v.account_id)=(a.business_id,a.id) ORDER BY v.version DESC LIMIT 1);
$mapping$;
CREATE FUNCTION crest_private.business_transfer_receipt(leg crest.business_transfer_legs)
RETURNS jsonb LANGUAGE sql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on AS $receipt$
 SELECT jsonb_build_object('schemaVersion',1,'businessId',leg.business_id,'transferId',leg.transfer_id,'legId',leg.id,
  'operationId',leg.operation_id,'kind',leg.kind,'actualOn',leg.actual_on,'grossCents',leg.gross_cents::text,
  'netCents',leg.net_cents::text,'feeState',leg.fee_state,'feeCents',leg.fee_cents::text,
  'eventId',e.id,'remainingTransitCents',CASE WHEN initial.kind='same_day' THEN '0' ELSE
   (t.gross_cents::numeric-coalesce((SELECT sum(l.gross_cents::numeric) FROM crest.business_transfer_legs l
    JOIN crest.financial_events le ON(le.business_id,le.business_transfer_leg_id)=(l.business_id,l.id)
    JOIN crest.atomic_finance_groups lg ON(lg.business_id,lg.id)=(le.business_id,le.group_id)
    WHERE(l.business_id,l.transfer_id)=(leg.business_id,leg.transfer_id) AND l.kind IN('arrival','return') AND lg.commit_sequence<=g.commit_sequence),0))::text END)
 FROM crest.business_money_transfers t
 JOIN crest.business_transfer_legs initial ON(initial.business_id,initial.transfer_id)=(t.business_id,t.id) AND initial.kind IN('dispatch','same_day')
 JOIN crest.financial_events e ON(e.business_id,e.business_transfer_leg_id)=(leg.business_id,leg.id)
 JOIN crest.atomic_finance_groups g ON(g.business_id,g.id)=(e.business_id,e.group_id)
 WHERE(t.business_id,t.id)=(leg.business_id,leg.transfer_id);
$receipt$;
REVOKE ALL ON FUNCTION crest_private.business_transfer_mapping(uuid,text,date),crest_private.business_transfer_receipt(crest.business_transfer_legs) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.business_transfer_mapping(uuid,text,date),crest_private.business_transfer_receipt(crest.business_transfer_legs) TO crest_finance_account_owner,crest_finance_integrity_owner;
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.verify_business_transfer(business uuid,event uuid)
RETURNS void LANGUAGE plpgsql SET search_path=pg_catalog,pg_temp SET row_security=on AS $verify$
DECLARE e crest.financial_events;l crest.business_transfer_legs;t crest.business_money_transfers;initial crest.business_transfer_legs;
 origin crest.money_channel_versions;destination crest.money_channel_versions;
 transit crest.account_mapping_versions;fee crest.account_mapping_versions;journal uuid;expected_receipt jsonb;
BEGIN
 SELECT * INTO STRICT e FROM crest.financial_events WHERE(business_id,id)=(business,event);
 SELECT * INTO STRICT l FROM crest.business_transfer_legs WHERE(business_id,id)=(business,e.business_transfer_leg_id);
 SELECT * INTO STRICT t FROM crest.business_money_transfers WHERE(business_id,id)=(business,l.transfer_id);
 SELECT * INTO initial FROM crest.business_transfer_legs WHERE(business_id,transfer_id)=(business,t.id) AND kind IN('dispatch','same_day');
 SELECT * INTO origin FROM crest.money_channel_versions WHERE(business_id,id)=(business,l.origin_version_id);
 SELECT * INTO destination FROM crest.money_channel_versions WHERE(business_id,id)=(business,l.destination_version_id);
 SELECT * INTO transit FROM crest.account_mapping_versions WHERE(business_id,id)=(business,l.transit_mapping_id);
 SELECT * INTO fee FROM crest.account_mapping_versions WHERE(business_id,id)=(business,l.fee_mapping_id);
 SELECT id INTO journal FROM crest.journal_entries WHERE(business_id,event_id)=(business,event) AND entry_sequence=1;
 expected_receipt:=crest_private.business_transfer_receipt(l);
 IF initial.id IS NULL OR(initial.gross_cents,initial.operation_id,initial.created_by) IS DISTINCT FROM(t.gross_cents,t.operation_id,t.created_by)
  OR(initial.kind='same_day' AND l.id<>initial.id) OR l.actual_on<initial.actual_on
  OR(e.template,e.template_version,e.event_sequence,e.effective_on) IS DISTINCT FROM
   (CASE l.kind WHEN 'dispatch' THEN 'P17' WHEN 'same_day' THEN 'P19' ELSE 'P18' END,1,1,l.actual_on)
  OR e.posted_at<l.created_at OR l.actual_on>(e.posted_at AT TIME ZONE e.time_zone)::date
  OR(origin.channel_id,destination.channel_id,origin.account_id,destination.account_id) IS DISTINCT FROM
   (t.origin_channel_id,t.destination_channel_id,t.origin_account_id,t.destination_account_id)
  OR l.origin_version_id IS DISTINCT FROM(CASE WHEN l.kind='arrival' THEN initial.origin_version_id ELSE crest_private.direct_receipt_channel(business,t.origin_channel_id,l.actual_on,e.time_zone) END)
  OR l.destination_version_id IS DISTINCT FROM(CASE WHEN l.kind='return' THEN initial.destination_version_id ELSE crest_private.direct_receipt_channel(business,t.destination_channel_id,l.actual_on,e.time_zone) END)
  OR(l.kind<>'same_day' AND(l.transit_mapping_id IS DISTINCT FROM crest_private.business_transfer_mapping(business,'transfer_transit',l.actual_on)
    OR transit.account_id IS DISTINCT FROM(SELECT m.account_id FROM crest.account_mapping_versions m WHERE(m.business_id,m.id)=(business,initial.transit_mapping_id))))
  OR(l.fee_cents>0 AND l.fee_mapping_id IS DISTINCT FROM crest_private.business_transfer_mapping(business,'fee',l.actual_on))
  OR transit.account_id IN(t.origin_account_id,t.destination_account_id) OR fee.account_id IN(t.origin_account_id,t.destination_account_id,transit.account_id)
  OR (SELECT count(*) FROM crest.business_transfer_legs s WHERE(s.business_id,s.transfer_id)=(business,t.id))>10000
  OR (SELECT coalesce(sum(s.gross_cents::numeric),0) FROM crest.business_transfer_legs s WHERE(s.business_id,s.transfer_id)=(business,t.id) AND s.kind IN('arrival','return'))>t.gross_cents
  OR NOT EXISTS(SELECT FROM crest.atomic_finance_groups g
   JOIN crest_private.operations o ON(o.business_id,o.operation_id,o.actor_id)=(g.business_id,g.operation_id,g.created_by)
   JOIN crest.accounting_periods p ON(p.business_id,p.id)=(e.business_id,e.period_id)
   JOIN crest_private.audit_events a ON(a.business_id,a.operation_id,a.actor_id)=(o.business_id,o.operation_id,o.actor_id)
   WHERE(g.business_id,g.id,g.operation_id,g.created_by)=(business,e.group_id,l.operation_id,l.created_by)
    AND o.command_type='finance.business_transfer.record' AND o.state='committed' AND o.recovery_epoch=g.recovery_epoch
    AND o.result=expected_receipt AND expected_receipt IS NOT NULL
    AND a.entity_kind='business_transfer_legs' AND a.entity_id=l.id AND a.entity_version=1 AND a.action='record' AND a.reason=l.reason
    AND a.delta=jsonb_build_object('schemaVersion',1,'before',NULL,'after',expected_receipt)
    AND e.time_zone=p.time_zone AND l.actual_on BETWEEN p.starts_on AND p.through_on
    AND e.period_generation=coalesce((SELECT max(k.generation) FROM crest.accounting_period_locks k WHERE(k.business_id,k.period_id)=(p.business_id,p.id)),0)
    AND e.period_generation%2=0)
  OR journal IS NULL OR(SELECT count(*) FROM crest.journal_entries WHERE(business_id,event_id)=(business,event))<>1
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BUSINESS_TRANSFER_SOURCE_REQUIRED';END IF;
 -- Check the complete movement set in both directions, including source ownership.
 IF EXISTS(WITH expected(account_id,evidence_id,signed_cents) AS(
  SELECT t.origin_account_id,l.outflow_evidence_id,-l.gross_cents WHERE l.kind IN('dispatch','same_day')
  UNION ALL SELECT CASE WHEN l.kind='return' THEN t.origin_account_id ELSE t.destination_account_id END,l.inflow_evidence_id,l.net_cents WHERE l.net_cents>0
 ),actual AS(SELECT account_id,evidence_id,signed_cents FROM crest.money_movements WHERE(business_id,event_id)=(business,event))
 (SELECT * FROM expected EXCEPT ALL SELECT * FROM actual) UNION ALL(SELECT * FROM actual EXCEPT ALL SELECT * FROM expected))
 OR EXISTS(SELECT FROM crest.money_movements m LEFT JOIN crest.external_money_evidence x ON(x.business_id,x.id)=(m.business_id,m.evidence_id)
  WHERE(m.business_id,m.event_id)=(business,event) AND(m.business_transfer_leg_id IS DISTINCT FROM l.id OR x.id IS NULL
   OR(x.external_account_id,x.signed_cents,x.confirmed_on,x.provider_namespace) IS DISTINCT FROM
    (m.account_id,m.signed_cents,l.actual_on,CASE WHEN m.signed_cents<0 OR l.kind='return' THEN origin.provider_namespace ELSE destination.provider_namespace END)))
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BUSINESS_TRANSFER_MONEY_REQUIRED';END IF;
 -- No caller-supplied journal. Exact source-derived nonzero rows only.
 IF EXISTS(WITH expected(account_id,purpose,debit_cents,credit_cents,fixed_mapping_id,money_movement_id,business_transfer_leg_id) AS(
  SELECT t.origin_account_id,'transfer_origin_money'::text,0::bigint,l.gross_cents,NULL::uuid,m.id,l.id FROM crest.money_movements m
   WHERE(m.business_id,m.event_id)=(business,event) AND m.signed_cents<0
  UNION ALL SELECT m.account_id,CASE WHEN l.kind='return' THEN 'transfer_origin_money' ELSE 'transfer_destination_money' END,l.net_cents,0,NULL,m.id,l.id FROM crest.money_movements m WHERE(m.business_id,m.event_id)=(business,event) AND m.signed_cents>0
  UNION ALL SELECT transit.account_id,'transfer_transit',CASE WHEN l.kind='dispatch' THEN l.gross_cents ELSE 0 END,CASE WHEN l.kind='dispatch' THEN 0 ELSE l.gross_cents END,l.transit_mapping_id,NULL,l.id WHERE l.kind<>'same_day'
  UNION ALL SELECT fee.account_id,'transfer_fee',l.fee_cents,0,l.fee_mapping_id,NULL,l.id WHERE l.fee_cents>0
 ),actual AS(SELECT account_id,purpose,debit_cents,credit_cents,fixed_mapping_id,money_movement_id,business_transfer_leg_id FROM crest.journal_lines WHERE(business_id,entry_id)=(business,journal))
 (SELECT * FROM expected EXCEPT ALL SELECT * FROM actual) UNION ALL(SELECT * FROM actual EXCEPT ALL SELECT * FROM expected))
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BUSINESS_TRANSFER_JOURNAL_REQUIRED';END IF;
END $verify$;
REVOKE ALL ON FUNCTION crest_private.verify_business_transfer(uuid,uuid) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
-- Source insertion must finish with its own posting; FK existence is insufficient.
SET LOCAL ROLE crest_schema_owner;
CREATE FUNCTION crest_private.verify_business_transfer_rows()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $rows$
DECLARE leg_id uuid;event_id uuid;
BEGIN
 IF TG_TABLE_NAME='business_money_transfers' THEN
  SELECT id INTO leg_id FROM crest.business_transfer_legs WHERE(business_id,transfer_id)=(NEW.business_id,NEW.id) AND kind IN('dispatch','same_day');
 ELSE leg_id:=NEW.id;END IF;
 SELECT id INTO event_id FROM crest.financial_events WHERE(business_id,business_transfer_leg_id)=(NEW.business_id,leg_id);
 IF event_id IS NULL THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BUSINESS_TRANSFER_POSTING_REQUIRED';END IF;
 PERFORM crest_private.verify_business_transfer(NEW.business_id,event_id);RETURN NULL;
END $rows$;
REVOKE ALL ON FUNCTION crest_private.verify_business_transfer_rows() FROM PUBLIC;
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
ALTER FUNCTION crest_private.verify_business_transfer_rows() OWNER TO crest_finance_integrity_owner;
GRANT EXECUTE ON FUNCTION crest_private.verify_business_transfer_rows() TO crest_schema_owner;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
SET LOCAL ROLE crest_schema_owner;
CREATE CONSTRAINT TRIGGER business_transfer_posting AFTER INSERT ON crest.business_money_transfers DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION crest_private.verify_business_transfer_rows();
CREATE CONSTRAINT TRIGGER business_transfer_posting AFTER INSERT ON crest.business_transfer_legs DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION crest_private.verify_business_transfer_rows();
RESET ROLE;
