RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
CREATE FUNCTION crest_private.deposit_selection182(tenant uuid,leg uuid)
RETURNS jsonb LANGUAGE sql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on AS $sql$
 SELECT CASE WHEN count(*)=0 THEN '{}'::jsonb ELSE jsonb_build_object(
   'checkItems',jsonb_agg(jsonb_build_object('source',CASE WHEN d.payment_id IS NULL THEN 'opening' ELSE 'receipt' END,
     'id',coalesce(d.payment_id,d.opening_component_id)) ORDER BY d.sequence)) END
 FROM crest.deposit_check_items d WHERE (d.business_id,d.leg_id)=(tenant,leg);
$sql$;

-- Each leg explicitly selects the instruments leaving custody, arriving
-- at the bank or physically returning from transit. A bank fee does not
-- shrink the check itself or masquerade as a partial deposit.
CREATE FUNCTION crest_private.save_deposit_items182(tenant uuid,leg uuid,choices jsonb)
RETURNS void LANGUAGE plpgsql SET search_path=pg_catalog,pg_temp SET row_security=on AS $sql$
BEGIN
 IF choices IS NULL THEN RETURN; END IF;
 IF jsonb_typeof(choices) IS DISTINCT FROM 'array' OR jsonb_array_length(choices) NOT BETWEEN 1 AND 100
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CHECK_SELECTION_REQUIRED';END IF;
 IF EXISTS(SELECT FROM jsonb_array_elements(choices) AS t(v)
   WHERE jsonb_typeof(v)<>'object' OR v-ARRAY['source','id']<>'{}'::jsonb
     OR coalesce(v->>'source','') NOT IN ('receipt','opening')
     OR coalesce(v->>'id','')!~'^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$')
   OR (SELECT count(DISTINCT v->>'id') FROM jsonb_array_elements(choices) AS t(v))<>jsonb_array_length(choices)
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CHECK_SELECTION_REQUIRED';END IF;
 INSERT INTO crest.deposit_check_items(business_id,leg_id,sequence,payment_id,opening_component_id)
 SELECT tenant,leg,pos::integer,CASE WHEN v->>'source'='receipt' THEN (v->>'id')::uuid END,
   CASE WHEN v->>'source'='opening' THEN (v->>'id')::uuid END
 FROM jsonb_array_elements(choices) WITH ORDINALITY AS t(v,pos);
END $sql$;

CREATE FUNCTION crest_private.verify_physical_transfer182(tenant uuid,l crest.business_transfer_legs,
  origin crest.money_channel_versions,destination crest.money_channel_versions)
RETURNS void LANGUAGE plpgsql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on AS $sql$
DECLARE items uuid[]; sequence_no bigint; matches integer; total numeric; valid boolean;
BEGIN
 IF destination.kind='checks' OR origin.kind='checks' AND destination.kind<>'bank' THEN
   RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CHECK_BANK_DEPOSIT_REQUIRED';
 END IF;
 IF origin.kind IN ('cash','checks') AND l.kind IN ('same_day','dispatch')
   AND NOT EXISTS(SELECT FROM crest.external_money_evidence x WHERE (x.business_id,x.id)=(tenant,l.outflow_evidence_id)
     AND (x.id_namespace,x.external_id)=('physical_out_v1',l.id::text))
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='PHYSICAL_TRANSFER_EVIDENCE_REQUIRED'; END IF;
 IF ((l.kind='return' AND origin.kind IN ('cash','checks'))
      OR (l.kind IN ('same_day','arrival') AND destination.kind='cash'))
   AND NOT EXISTS(SELECT FROM crest.external_money_evidence x WHERE (x.business_id,x.id)=(tenant,l.inflow_evidence_id)
     AND (x.id_namespace,x.external_id)=('physical_in_v1',l.id::text))
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='PHYSICAL_TRANSFER_EVIDENCE_REQUIRED'; END IF;
 SELECT array_agg(coalesce(payment_id,opening_component_id) ORDER BY sequence) INTO items
   FROM crest.deposit_check_items WHERE (business_id,leg_id)=(tenant,l.id);
 IF (origin.kind='checks') IS DISTINCT FROM (items IS NOT NULL) OR
   (origin.kind='checks' AND (l.kind='return' AND l.net_cents IS DISTINCT FROM l.gross_cents
     OR l.unclassified_dispatch_resolution_id IS NOT NULL))
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CHECK_SELECTION_REQUIRED'; END IF;
 IF items IS NULL THEN RETURN; END IF;
 SELECT g.commit_sequence INTO STRICT sequence_no FROM crest.financial_events e
   JOIN crest.atomic_finance_groups g ON (g.business_id,g.id)=(tenant,e.group_id)
   WHERE (e.business_id,e.business_transfer_leg_id)=(tenant,l.id);
 SELECT count(*),sum(p.cents),bool_and(
   p.last_on<=l.actual_on AND p.dated_on<=l.actual_on AND p.account_id=origin.account_id
   AND CASE WHEN l.kind IN ('dispatch','same_day') THEN p.status='held'
            ELSE p.status='in_transit' AND p.transfer_id=l.transfer_id END)
 INTO matches,total,valid
 FROM crest.deposit_check_items d JOIN crest_private.check_positions182(tenant,items,NULL,sequence_no) p
   ON p.item_id=coalesce(d.payment_id,d.opening_component_id) AND (p.source='receipt')=(d.payment_id IS NOT NULL)
 WHERE (d.business_id,d.leg_id)=(tenant,l.id);
 IF matches<>cardinality(items) OR valid IS NOT TRUE OR total IS DISTINCT FROM l.gross_cents::numeric OR
   EXISTS(SELECT FROM crest.deposit_check_items d WHERE (d.business_id,d.leg_id)=(tenant,l.id) AND d.sequence>matches)
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CHECK_CUSTODY_OR_AMOUNT_CHANGED'; END IF;
END $sql$;

-- A pending deposit is not cash in the drawer. A settled check that
-- fails is charged to the bank that actually debited the funds. A
-- returned paper check still on hand leaves the 1020 inventory.
CREATE FUNCTION crest_private.verify_check_failure182(tenant uuid,f crest.collection_failures)
RETURNS void LANGUAGE plpgsql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on AS $sql$
DECLARE original text; destination text; sequence_no bigint; before_row record;
BEGIN
 SELECT c.kind INTO STRICT original FROM crest.payments p
 JOIN crest.money_channel_versions c ON (c.business_id,c.id)=(tenant,p.channel_version_id)
 WHERE (p.business_id,p.id)=(tenant,f.payment_id);
 SELECT kind INTO STRICT destination FROM crest.money_channel_versions WHERE (business_id,id)=(tenant,f.channel_version_id);
 IF original<>'checks' THEN
   IF destination='checks' OR f.kind='settled_failure' AND destination='cash'
   THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CHECK_CUSTODY_REQUIRED';END IF;
   RETURN;
 END IF;
 SELECT g.commit_sequence INTO STRICT sequence_no FROM crest.financial_events e
 JOIN crest.atomic_finance_groups g ON (g.business_id,g.id)=(tenant,e.group_id)
 WHERE (e.business_id,e.collection_failure_id)=(tenant,f.id);
 SELECT * INTO before_row FROM crest_private.check_positions182(tenant,ARRAY[f.payment_id],NULL,sequence_no);
 IF NOT FOUND OR f.effective_on<before_row.last_on OR (
    (before_row.status='held' AND destination='checks' AND f.money_account_id=before_row.account_id AND f.cents=before_row.cents)
    OR (before_row.status IN ('deposited','dishonored') AND before_row.bank_id IS NOT NULL
      AND f.kind='settled_failure' AND destination='bank' AND before_row.failed_cents+f.cents<=before_row.cents)
 ) IS NOT TRUE
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CHECK_FAILURE_CHANNEL_OR_AMOUNT_REQUIRED'; END IF;
END $sql$;

REVOKE ALL ON FUNCTION crest_private.deposit_selection182(uuid,uuid),
 crest_private.save_deposit_items182(uuid,uuid,jsonb),
 crest_private.verify_physical_transfer182(uuid,crest.business_transfer_legs,crest.money_channel_versions,crest.money_channel_versions),
 crest_private.verify_check_failure182(uuid,crest.collection_failures) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.save_deposit_items182(uuid,uuid,jsonb) TO crest_finance_account_owner;
GRANT EXECUTE ON FUNCTION crest_private.deposit_selection182(uuid,uuid),
 crest_private.verify_physical_transfer182(uuid,crest.business_transfer_legs,crest.money_channel_versions,crest.money_channel_versions),
 crest_private.verify_check_failure182(uuid,crest.collection_failures)
 TO crest_finance_account_owner,crest_finance_integrity_owner;
RESET ROLE;
