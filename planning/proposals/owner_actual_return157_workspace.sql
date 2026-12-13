-- Explicit actual-funded origin mapping and held v2 owner directory.
SET LOCAL ROLE crest_schema_owner;
DO $baseline$ DECLARE pin jsonb;BEGIN
 FOR pin IN SELECT value FROM jsonb_array_elements('[{"signature":"crest_private.owner_contribution_original_mapping(uuid,uuid)","owner":"crest_finance_integrity_owner","definer":false,"sha256":"aad691b769ee157fdc9d034e0b2cddabad433c2c5acd4448aa515985c6570645"},{"signature":"crest_private.owner_money_directory(uuid,text,date,uuid)","owner":"crest_finance_integrity_owner","definer":true,"sha256":"9d9a41f86fac16c5ff0375bc8548435ed96a7877bc0df0c11eaad791eb9da3c2"},{"signature":"crest_private.owner_money_history(uuid,text,uuid,date,bigint,bigint)","owner":"crest_finance_integrity_owner","definer":true,"sha256":"f1273725cd9b72ac1630e3a2fd54e03ddb02d0c795d97d7eb384a8a9fd6be75a"}]'::jsonb) LOOP
 IF NOT EXISTS(SELECT FROM pg_proc WHERE oid=to_regprocedure(pin->>'signature') AND proowner=(pin->>'owner')::regrole AND prosecdef=(pin->>'definer')::boolean AND encode(sha256(convert_to(replace(prosrc,E'\r\n',E'\n'),'UTF8')),'hex')=pin->>'sha256') THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_ACTUAL_RETURN_WORKSPACE_BASELINE_REQUIRED';END IF;
 END LOOP;
END $baseline$;
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE OR REPLACE FUNCTION crest_private.owner_contribution_original_mapping(business uuid,lot uuid) RETURNS uuid LANGUAGE sql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on AS $mapping$
 SELECT CASE WHEN l.source_funding_split_id IS NOT NULL THEN f.mapping_id WHEN l.source_actual_return_id IS NOT NULL THEN actual.contribution_mapping_id ELSE c.contribution_mapping_id END
 FROM crest.owner_contribution_lots l LEFT JOIN crest.owner_funding_splits f ON(f.business_id,f.id)=(l.business_id,l.source_funding_split_id)
 LEFT JOIN crest.owner_funding_corrections c ON(c.business_id,c.id)=(l.business_id,l.source_correction_id)
 LEFT JOIN crest.owner_actual_capital_returns actual ON(actual.business_id,actual.id)=(l.business_id,l.source_actual_return_id)
 WHERE(l.business_id,l.id)=(business,lot) AND((f.personal_kind,f.event_id,f.owner_actor_id,f.account_id,f.personal_cents)=('contribution'::text,l.event_id,l.owner_actor_id,l.account_id,l.cents)
 OR(c.kind,c.result_contribution_id,c.owner_actor_id,c.contribution_account_id,c.new_contribution_cents)=('obligation_to_contribution'::text,l.id,l.owner_actor_id,l.account_id,l.cents) AND EXISTS(SELECT FROM crest.financial_events e WHERE(e.business_id,e.id,e.owner_funding_correction_id)=(l.business_id,l.event_id,c.id))
 OR(actual.contribution_lot_id,actual.owner_actor_id,actual.contribution_account_id,actual.cents)=(l.id,l.owner_actor_id,l.account_id,l.cents) AND l.source_funding_split_id IS NULL AND l.source_correction_id IS NULL AND EXISTS(SELECT FROM crest.financial_events e WHERE(e.business_id,e.id,e.owner_actual_capital_return_id,e.template,e.template_version)=(l.business_id,l.event_id,actual.id,'P21'::text,5)));
$mapping$;
CREATE OR REPLACE FUNCTION crest_private.owner_money_directory(business uuid,root_kind text,through_on date,after_id uuid)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $directory$
DECLARE listed jsonb;result jsonb;more boolean;cursor uuid;summary jsonb;row record;available jsonb;items jsonb:='[]'::jsonb;n integer:=0;
BEGIN
 IF EXISTS(SELECT FROM crest.owner_actual_capital_returns actual WHERE actual.business_id=business) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_ACTUAL_RETURN_DIRECTORY_VOCABULARY_REQUIRED';END IF;
 IF business IS DISTINCT FROM nullif(current_setting('crest.business_id',true),'')::uuid OR root_kind IS NULL OR root_kind NOT IN('contribution','obligation','custody') THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_MONEY_SCOPE_REQUIRED';END IF;
 PERFORM crest_private.verify_owner_custody_sources(business);
 PERFORM crest_private.verify_owner_contribution_movements(business);
 PERFORM crest_private.verify_owner_obligation_capacity(business);
 FOR row IN
  WITH roots AS(
   SELECT c.id,c.owner_actor_id,c.account_id,c.cents,c.event_id,CASE WHEN c.source_correction_id IS NULL THEN 'owner_paid_expense' ELSE 'funding_correction' END AS source_kind,c.source_funding_split_id AS funding_id,c.source_correction_id AS correction_id,NULL::uuid AS channel_id,NULL::uuid AS opening_component_id FROM crest.owner_contribution_lots c WHERE root_kind='contribution' AND c.business_id=business
   UNION ALL SELECT o.id,o.owner_actor_id,o.account_id,o.cents,o.event_id,CASE WHEN o.source_opening_component_id IS NOT NULL THEN 'approved_opening' WHEN o.source_correction_id IS NOT NULL THEN 'funding_correction' ELSE 'owner_paid_expense' END,o.source_funding_split_id,o.source_correction_id,NULL::uuid,o.source_opening_component_id FROM crest.owner_obligations o WHERE root_kind='obligation' AND o.business_id=business
   UNION ALL SELECT l.id,m.owner_actor_id,m.account_id,l.cents,m.event_id,CASE WHEN m.cause='opening' THEN 'approved_opening' ELSE 'customer_receipt' END,NULL::uuid,NULL::uuid,m.channel_id,m.opening_component_id FROM crest.owner_custody_lots l JOIN crest.owner_custody_movements m ON(m.business_id,m.id)=(l.business_id,l.movement_id) WHERE root_kind='custody' AND l.business_id=business
  ) SELECT r.*,e.effective_on,a.code,v.name FROM roots r JOIN crest.financial_events e ON(e.business_id,e.id)=(business,r.event_id) JOIN crest.accounts a ON(a.business_id,a.id)=(business,r.account_id) JOIN LATERAL(SELECT v.name FROM crest.account_versions v WHERE(v.business_id,v.account_id)=(a.business_id,a.id) ORDER BY v.version DESC LIMIT 1)v ON true WHERE e.effective_on<=through_on AND(after_id IS NULL OR r.id>after_id) ORDER BY r.id LIMIT 51
 LOOP
  n:=n+1;IF n=51 THEN EXIT;END IF;
  PERFORM crest_private.verify_finance_event_posting(business,row.event_id);
  available:=crest_private.owner_money_available(business,root_kind,row.id,through_on);
  items:=items||jsonb_build_array(jsonb_build_object('id',row.id,'ownerId',row.owner_actor_id,'accountId',row.account_id,'accountCode',row.code,'accountName',row.name,'originalCents',row.cents::text,'availableCents',available->>'availableCents','slices',available->'slices','effectiveOn',row.effective_on,'eventId',row.event_id,'sourceKind',row.source_kind,'fundingId',row.funding_id,'correctionId',row.correction_id,'channelId',row.channel_id,'openingComponentId',row.opening_component_id));cursor:=row.id;
 END LOOP;
 SELECT jsonb_build_object('contributionCents',coalesce(sum(CASE WHEN a.code='3100' THEN l.credit_cents::numeric-l.debit_cents ELSE 0 END),0)::text,'owedToOwnerCents',coalesce(sum(CASE WHEN a.code='2350' THEN l.credit_cents::numeric-l.debit_cents ELSE 0 END),0)::text,'businessCustodyCents',coalesce(sum(CASE WHEN a.control_kind='owner_custody' THEN l.debit_cents::numeric-l.credit_cents ELSE 0 END),0)::text) INTO summary
 FROM crest.journal_lines l JOIN crest.journal_entries j ON(j.business_id,j.id)=(l.business_id,l.entry_id) JOIN crest.financial_events e ON(e.business_id,e.id)=(j.business_id,j.event_id) JOIN crest.accounts a ON(a.business_id,a.id)=(l.business_id,l.account_id) WHERE l.business_id=business AND e.effective_on<=through_on;
 result:=jsonb_build_object('schemaVersion',1,'businessId',business,'actualOn',through_on,'kind',root_kind,'financeSequence',(SELECT coalesce(max(g.commit_sequence),0)::text FROM crest.atomic_finance_groups g WHERE g.business_id=business),'summary',summary,'rows',items,'nextCursor',CASE WHEN n=51 THEN cursor END,'completeBooks',false);
 IF octet_length(result::text)>1048576 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='OWNER_MONEY_DIRECTORY_CAPACITY_REQUIRED';END IF;RETURN result;
END $directory$;
CREATE OR REPLACE FUNCTION crest_private.owner_money_history(business uuid,root_kind text,root_id uuid,through_on date,before_commit bigint,before_event bigint)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $history$
DECLARE available jsonb;original bigint;items jsonb:='[]'::jsonb;item record;n integer:=0;cursor_commit bigint;cursor_event bigint;result jsonb;
BEGIN
 IF business IS DISTINCT FROM nullif(current_setting('crest.business_id',true),'')::uuid OR root_kind IS NULL OR root_kind NOT IN('contribution','obligation','custody') OR root_id IS NULL OR through_on IS NULL OR(before_commit IS NULL) IS DISTINCT FROM(before_event IS NULL) OR before_commit<1 OR before_event<1 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_MONEY_HISTORY_SCOPE_REQUIRED';END IF;
 IF EXISTS(SELECT FROM crest.owner_actual_capital_returns actual WHERE actual.business_id=business) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_ACTUAL_RETURN_HISTORY_VOCABULARY_REQUIRED';END IF;
 PERFORM crest_private.verify_owner_custody_sources(business);PERFORM crest_private.verify_owner_contribution_movements(business);PERFORM crest_private.verify_owner_obligation_capacity(business);
 available:=crest_private.owner_money_available(business,root_kind,root_id,through_on);
 SELECT r.cents INTO STRICT original FROM(
  SELECT c.cents FROM crest.owner_contribution_lots c WHERE root_kind='contribution' AND(c.business_id,c.id)=(business,root_id)
  UNION ALL SELECT o.cents FROM crest.owner_obligations o WHERE root_kind='obligation' AND(o.business_id,o.id)=(business,root_id)
  UNION ALL SELECT l.cents FROM crest.owner_custody_lots l WHERE root_kind='custody' AND(l.business_id,l.id)=(business,root_id)
 )r;
 FOR item IN
  WITH uses AS(
   SELECT c.event_id,'origin'::text AS kind,'created'::text AS effect,c.cents FROM crest.owner_contribution_lots c WHERE root_kind='contribution' AND(c.business_id,c.id)=(business,root_id)
   UNION ALL SELECT o.event_id,'origin','created',o.cents FROM crest.owner_obligations o WHERE root_kind='obligation' AND(o.business_id,o.id)=(business,root_id)
   UNION ALL SELECT m.event_id,'origin','created',l.cents FROM crest.owner_custody_lots l JOIN crest.owner_custody_movements m ON(m.business_id,m.id)=(l.business_id,l.movement_id) WHERE root_kind='custody' AND(l.business_id,l.id)=(business,root_id)
   UNION ALL SELECT m.event_id,m.kind,CASE WHEN m.kind IN('conversion_restore','capital_return_restore') THEN 'restored' ELSE 'used' END,m.cents FROM crest.owner_contribution_movements m WHERE root_kind='contribution' AND(m.business_id,m.contribution_lot_id)=(business,root_id)
   UNION ALL SELECT x.event_id,x.kind,'used',x.cents FROM crest_private.owner_obligation_consumed_ranges(business) x WHERE root_kind='obligation' AND x.obligation_id=root_id
   UNION ALL SELECT m.event_id,m.kind,CASE WHEN m.kind='restore' THEN 'restored' ELSE 'used' END,m.cents FROM crest.owner_custody_range_movements m WHERE root_kind='custody' AND(m.business_id,m.lot_id)=(business,root_id)
  ),events AS(
   SELECT u.event_id,u.kind,u.effect,sum(u.cents::numeric)::bigint AS cents FROM uses u GROUP BY u.event_id,u.kind,u.effect
  ) SELECT x.*,e.effective_on,e.event_sequence,g.commit_sequence,g.created_at,g.created_by,
    coalesce(s.reason,c.reason,r.reason,f.reason) AS reason,coalesce(s.evidence,c.evidence,r.evidence,f.evidence) AS evidence,
    CASE WHEN r.id IS NOT NULL THEN 'capital_return_reversal' WHEN s.id IS NOT NULL THEN 'owner_settlement' WHEN c.id IS NOT NULL THEN 'funding_correction' WHEN e.posted_expense_id IS NOT NULL THEN 'expense' ELSE 'original' END AS source_kind,
    coalesce(r.id,s.id,c.id,e.posted_expense_id,e.id) AS source_id
  FROM events x JOIN crest.financial_events e ON(e.business_id,e.id)=(business,x.event_id) JOIN crest.atomic_finance_groups g ON(g.business_id,g.id)=(e.business_id,e.group_id)
  LEFT JOIN crest.owner_settlements s ON(s.business_id,s.id)=(e.business_id,e.owner_settlement_id)
  LEFT JOIN crest.owner_funding_corrections c ON(c.business_id,c.id)=(e.business_id,e.owner_funding_correction_id)
  LEFT JOIN crest.owner_capital_return_reversals r ON(r.business_id,r.id)=(e.business_id,e.owner_capital_return_reversal_id)
  LEFT JOIN crest.owner_funding_splits f ON(f.business_id,f.event_id)=(e.business_id,e.id)
  WHERE e.effective_on<=through_on AND(before_commit IS NULL OR(g.commit_sequence,e.event_sequence)<(before_commit,before_event)) ORDER BY g.commit_sequence DESC,e.event_sequence DESC LIMIT 51
 LOOP
  n:=n+1;IF n=51 THEN EXIT;END IF;
  PERFORM crest_private.verify_finance_event_posting(business,item.event_id);
  items:=items||jsonb_build_array(jsonb_build_object('eventId',item.event_id,'effectiveOn',item.effective_on,'commitSequence',item.commit_sequence::text,'eventSequence',item.event_sequence::text,'recordedAt',to_char(item.created_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),'actorId',item.created_by,'kind',item.kind,'effect',item.effect,'cents',item.cents::text,'sourceKind',item.source_kind,'sourceId',item.source_id,'reason',item.reason,'evidence',item.evidence));cursor_commit:=item.commit_sequence;cursor_event:=item.event_sequence;
 END LOOP;
 result:=jsonb_build_object('schemaVersion',1,'businessId',business,'rootId',root_id,'kind',root_kind,'actualOn',through_on,'originalCents',original::text,'availableCents',available->>'availableCents','financeSequence',(SELECT coalesce(max(g.commit_sequence),0)::text FROM crest.atomic_finance_groups g WHERE g.business_id=business),'rows',items,'nextCursor',CASE WHEN n=51 THEN jsonb_build_object('commitSequence',cursor_commit::text,'eventSequence',cursor_event::text) END,'completeBooks',false);
 IF octet_length(result::text)>1048576 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='OWNER_MONEY_HISTORY_CAPACITY_REQUIRED';END IF;RETURN result;
END $history$;
CREATE FUNCTION crest_private.owner_money_directory_v2(business uuid,root_kind text,through_on date,after_id uuid)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $directory$
DECLARE listed jsonb;result jsonb;more boolean;cursor uuid;summary jsonb;row record;available jsonb;items jsonb:='[]'::jsonb;n integer:=0;
BEGIN
 IF business IS DISTINCT FROM nullif(current_setting('crest.business_id',true),'')::uuid OR root_kind IS NULL OR root_kind NOT IN('contribution','obligation','custody') THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_MONEY_SCOPE_REQUIRED';END IF;
 PERFORM crest_private.verify_owner_custody_sources(business);
 PERFORM crest_private.verify_owner_contribution_movements(business);
 PERFORM crest_private.verify_owner_obligation_capacity(business);
 FOR row IN
  WITH roots AS(
   SELECT c.id,c.owner_actor_id,c.account_id,c.cents,c.event_id,CASE WHEN c.source_actual_return_id IS NOT NULL THEN 'actual_capital_return' WHEN c.source_correction_id IS NULL THEN 'owner_paid_expense' ELSE 'funding_correction' END AS source_kind,c.source_funding_split_id AS funding_id,c.source_correction_id AS correction_id,NULL::uuid AS channel_id,NULL::uuid AS opening_component_id,c.source_actual_return_id AS actual_return_id FROM crest.owner_contribution_lots c WHERE root_kind='contribution' AND c.business_id=business
   UNION ALL SELECT o.id,o.owner_actor_id,o.account_id,o.cents,o.event_id,CASE WHEN o.source_opening_component_id IS NOT NULL THEN 'approved_opening' WHEN o.source_correction_id IS NOT NULL THEN 'funding_correction' ELSE 'owner_paid_expense' END,o.source_funding_split_id,o.source_correction_id,NULL::uuid,o.source_opening_component_id,NULL::uuid FROM crest.owner_obligations o WHERE root_kind='obligation' AND o.business_id=business
   UNION ALL SELECT l.id,m.owner_actor_id,m.account_id,l.cents,m.event_id,CASE WHEN m.cause='contribution' THEN 'actual_capital_return' WHEN m.cause='opening' THEN 'approved_opening' ELSE 'customer_receipt' END,NULL::uuid,NULL::uuid,m.channel_id,m.opening_component_id,(SELECT actual.id FROM crest.owner_actual_capital_returns actual WHERE(actual.business_id,actual.custody_lot_id)=(l.business_id,l.id)) FROM crest.owner_custody_lots l JOIN crest.owner_custody_movements m ON(m.business_id,m.id)=(l.business_id,l.movement_id) WHERE root_kind='custody' AND l.business_id=business
  ) SELECT r.*,e.effective_on,a.code,v.name FROM roots r JOIN crest.financial_events e ON(e.business_id,e.id)=(business,r.event_id) JOIN crest.accounts a ON(a.business_id,a.id)=(business,r.account_id) JOIN LATERAL(SELECT v.name FROM crest.account_versions v WHERE(v.business_id,v.account_id)=(a.business_id,a.id) ORDER BY v.version DESC LIMIT 1)v ON true WHERE e.effective_on<=through_on AND(after_id IS NULL OR r.id>after_id) ORDER BY r.id LIMIT 51
 LOOP
  n:=n+1;IF n=51 THEN EXIT;END IF;
  PERFORM crest_private.verify_finance_event_posting(business,row.event_id);
  available:=crest_private.owner_money_available(business,root_kind,row.id,through_on);
  items:=items||jsonb_build_array(jsonb_build_object('id',row.id,'ownerId',row.owner_actor_id,'accountId',row.account_id,'accountCode',row.code,'accountName',row.name,'originalCents',row.cents::text,'availableCents',available->>'availableCents','slices',available->'slices','effectiveOn',row.effective_on,'eventId',row.event_id,'sourceKind',row.source_kind,'fundingId',row.funding_id,'correctionId',row.correction_id,'channelId',row.channel_id,'openingComponentId',row.opening_component_id,'actualReturnId',row.actual_return_id));cursor:=row.id;
 END LOOP;
 SELECT jsonb_build_object('contributionCents',coalesce(sum(CASE WHEN a.code='3100' THEN l.credit_cents::numeric-l.debit_cents ELSE 0 END),0)::text,'owedToOwnerCents',coalesce(sum(CASE WHEN a.code='2350' THEN l.credit_cents::numeric-l.debit_cents ELSE 0 END),0)::text,'businessCustodyCents',coalesce(sum(CASE WHEN a.control_kind='owner_custody' THEN l.debit_cents::numeric-l.credit_cents ELSE 0 END),0)::text) INTO summary
 FROM crest.journal_lines l JOIN crest.journal_entries j ON(j.business_id,j.id)=(l.business_id,l.entry_id) JOIN crest.financial_events e ON(e.business_id,e.id)=(j.business_id,j.event_id) JOIN crest.accounts a ON(a.business_id,a.id)=(l.business_id,l.account_id) WHERE l.business_id=business AND e.effective_on<=through_on;
 result:=jsonb_build_object('schemaVersion',2,'businessId',business,'actualOn',through_on,'kind',root_kind,'financeSequence',(SELECT coalesce(max(g.commit_sequence),0)::text FROM crest.atomic_finance_groups g WHERE g.business_id=business),'summary',summary,'rows',items,'nextCursor',CASE WHEN n=51 THEN cursor END,'completeBooks',false);
 IF octet_length(result::text)>1048576 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='OWNER_MONEY_DIRECTORY_CAPACITY_REQUIRED';END IF;RETURN result;
END $directory$;
REVOKE ALL ON FUNCTION crest_private.owner_money_directory_v2(uuid,text,date,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.owner_money_directory_v2(uuid,text,date,uuid) TO crest_finance_account_owner;
CREATE FUNCTION crest_private.owner_money_history_v2(business uuid,root_kind text,root_id uuid,through_on date,before_commit bigint,before_event bigint)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $history$
DECLARE available jsonb;original bigint;items jsonb:='[]'::jsonb;item record;n integer:=0;cursor_commit bigint;cursor_event bigint;result jsonb;
BEGIN
 IF business IS DISTINCT FROM nullif(current_setting('crest.business_id',true),'')::uuid OR root_kind IS NULL OR root_kind NOT IN('contribution','obligation','custody') OR root_id IS NULL OR through_on IS NULL OR(before_commit IS NULL) IS DISTINCT FROM(before_event IS NULL) OR before_commit<1 OR before_event<1 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_MONEY_HISTORY_SCOPE_REQUIRED';END IF;
 PERFORM crest_private.verify_owner_custody_sources(business);PERFORM crest_private.verify_owner_contribution_movements(business);PERFORM crest_private.verify_owner_obligation_capacity(business);
 available:=crest_private.owner_money_available(business,root_kind,root_id,through_on);
 SELECT r.cents INTO STRICT original FROM(
  SELECT c.cents FROM crest.owner_contribution_lots c WHERE root_kind='contribution' AND(c.business_id,c.id)=(business,root_id)
  UNION ALL SELECT o.cents FROM crest.owner_obligations o WHERE root_kind='obligation' AND(o.business_id,o.id)=(business,root_id)
  UNION ALL SELECT l.cents FROM crest.owner_custody_lots l WHERE root_kind='custody' AND(l.business_id,l.id)=(business,root_id)
 )r;
 FOR item IN
  WITH uses AS(
   SELECT c.event_id,'origin'::text AS kind,'created'::text AS effect,c.cents FROM crest.owner_contribution_lots c WHERE root_kind='contribution' AND(c.business_id,c.id)=(business,root_id)
   UNION ALL SELECT o.event_id,'origin','created',o.cents FROM crest.owner_obligations o WHERE root_kind='obligation' AND(o.business_id,o.id)=(business,root_id)
   UNION ALL SELECT m.event_id,'origin','created',l.cents FROM crest.owner_custody_lots l JOIN crest.owner_custody_movements m ON(m.business_id,m.id)=(l.business_id,l.movement_id) WHERE root_kind='custody' AND(l.business_id,l.id)=(business,root_id)
   UNION ALL SELECT m.event_id,m.kind,CASE WHEN m.kind IN('conversion_restore','capital_return_restore') THEN 'restored' ELSE 'used' END,m.cents FROM crest.owner_contribution_movements m WHERE root_kind='contribution' AND(m.business_id,m.contribution_lot_id)=(business,root_id)
   UNION ALL SELECT x.event_id,x.kind,'used',x.cents FROM crest_private.owner_obligation_consumed_ranges(business) x WHERE root_kind='obligation' AND x.obligation_id=root_id
   UNION ALL SELECT m.event_id,m.kind,CASE WHEN m.kind='restore' THEN 'restored' ELSE 'used' END,m.cents FROM crest.owner_custody_range_movements m WHERE root_kind='custody' AND(m.business_id,m.lot_id)=(business,root_id)
   UNION ALL SELECT received.id,'actual_return_received','new_contribution',selected.cents FROM crest_private.owner_actual_return_selections(business,'contribution') selected JOIN crest.owner_contribution_movements returned_part ON(returned_part.business_id,returned_part.id)=(business,selected.original_movement_id) JOIN crest.financial_events received ON(received.business_id,received.owner_actual_capital_return_id)=(business,selected.receipt_id) WHERE root_kind='contribution' AND returned_part.contribution_lot_id=root_id
   UNION ALL SELECT received.id,'actual_return_received','new_contribution',selected.cents FROM crest_private.owner_actual_return_selections(business,'custody') selected JOIN crest.owner_custody_range_movements returned_part ON(returned_part.business_id,returned_part.id)=(business,selected.original_movement_id) JOIN crest.financial_events received ON(received.business_id,received.owner_actual_capital_return_id)=(business,selected.receipt_id) WHERE root_kind='custody' AND returned_part.lot_id=root_id
  ),events AS(
   SELECT u.event_id,u.kind,u.effect,sum(u.cents::numeric)::bigint AS cents FROM uses u GROUP BY u.event_id,u.kind,u.effect
  ) SELECT x.*,e.effective_on,e.event_sequence,g.commit_sequence,g.created_at,g.created_by,
    coalesce(actual.reason,s.reason,c.reason,r.reason,f.reason) AS reason,coalesce(actual.evidence,s.evidence,c.evidence,r.evidence,f.evidence) AS evidence,
    CASE WHEN actual.id IS NOT NULL THEN 'actual_capital_return' WHEN r.id IS NOT NULL THEN 'capital_return_reversal' WHEN s.id IS NOT NULL THEN 'owner_settlement' WHEN c.id IS NOT NULL THEN 'funding_correction' WHEN e.posted_expense_id IS NOT NULL THEN 'expense' ELSE 'original' END AS source_kind,
    coalesce(actual.id,r.id,s.id,c.id,e.posted_expense_id,e.id) AS source_id,actual.original_settlement_id,actual.contribution_lot_id,actual.custody_lot_id
  FROM events x JOIN crest.financial_events e ON(e.business_id,e.id)=(business,x.event_id) JOIN crest.atomic_finance_groups g ON(g.business_id,g.id)=(e.business_id,e.group_id)
  LEFT JOIN crest.owner_actual_capital_returns actual ON(actual.business_id,actual.id)=(e.business_id,e.owner_actual_capital_return_id)
  LEFT JOIN crest.owner_settlements s ON(s.business_id,s.id)=(e.business_id,e.owner_settlement_id)
  LEFT JOIN crest.owner_funding_corrections c ON(c.business_id,c.id)=(e.business_id,e.owner_funding_correction_id)
  LEFT JOIN crest.owner_capital_return_reversals r ON(r.business_id,r.id)=(e.business_id,e.owner_capital_return_reversal_id)
  LEFT JOIN crest.owner_funding_splits f ON(f.business_id,f.event_id)=(e.business_id,e.id)
  WHERE e.effective_on<=through_on AND(before_commit IS NULL OR(g.commit_sequence,e.event_sequence)<(before_commit,before_event)) ORDER BY g.commit_sequence DESC,e.event_sequence DESC LIMIT 51
 LOOP
  n:=n+1;IF n=51 THEN EXIT;END IF;
  PERFORM crest_private.verify_finance_event_posting(business,item.event_id);
  items:=items||jsonb_build_array(jsonb_build_object('eventId',item.event_id,'effectiveOn',item.effective_on,'commitSequence',item.commit_sequence::text,'eventSequence',item.event_sequence::text,'recordedAt',to_char(item.created_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),'actorId',item.created_by,'kind',item.kind,'effect',item.effect,'cents',item.cents::text,'sourceKind',item.source_kind,'sourceId',item.source_id,'reason',item.reason,'evidence',item.evidence,'originalSettlementId',item.original_settlement_id,'contributionLotId',item.contribution_lot_id,'custodyLotId',item.custody_lot_id));cursor_commit:=item.commit_sequence;cursor_event:=item.event_sequence;
 END LOOP;
 result:=jsonb_build_object('schemaVersion',2,'businessId',business,'rootId',root_id,'kind',root_kind,'actualOn',through_on,'originalCents',original::text,'availableCents',available->>'availableCents','financeSequence',(SELECT coalesce(max(g.commit_sequence),0)::text FROM crest.atomic_finance_groups g WHERE g.business_id=business),'rows',items,'nextCursor',CASE WHEN n=51 THEN jsonb_build_object('commitSequence',cursor_commit::text,'eventSequence',cursor_event::text) END,'completeBooks',false);
 IF octet_length(result::text)>1048576 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='OWNER_MONEY_HISTORY_CAPACITY_REQUIRED';END IF;RETURN result;
END $history$;
REVOKE ALL ON FUNCTION crest_private.owner_money_history_v2(uuid,text,uuid,date,bigint,bigint) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.owner_money_history_v2(uuid,text,uuid,date,bigint,bigint) TO crest_finance_account_owner;
RESET ROLE;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.read_fictional_owner_money_directory_v2(credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,actual_date date,root_kind text,after_id uuid)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $read$
DECLARE auth jsonb;business_date date;result jsonb;
BEGIN
 auth:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);business_date:=(clock_timestamp() AT TIME ZONE(auth->>'timezone'))::date;
 actual_date:=coalesce(actual_date,business_date);
 IF NOT isfinite(actual_date) OR actual_date<DATE '1900-01-01' OR actual_date>business_date OR root_kind IS NULL OR root_kind NOT IN('contribution','obligation','custody') THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_MONEY_DATE_KIND_REQUIRED';END IF;
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id','',true);
 PERFORM f.id FROM crest_private.finance_controls f WHERE f.business_id=business FOR SHARE;IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_NOT_READY';END IF;
 result:=crest_private.owner_money_directory_v2(business,root_kind,actual_date,after_id)||jsonb_build_object('businessOn',business_date,'timeZone',auth->>'timezone');
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);RETURN result;
END $read$;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_owner_money_directory_v2(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,date,text,uuid) FROM PUBLIC;
CREATE FUNCTION crest_commands.read_fictional_owner_money_history_v2(credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,actual_date date,root_kind text,root_id uuid,before_commit bigint,before_event bigint)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $read$
DECLARE auth jsonb;business_date date;result jsonb;
BEGIN
 auth:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);business_date:=(clock_timestamp() AT TIME ZONE(auth->>'timezone'))::date;
 IF actual_date IS NULL OR NOT isfinite(actual_date) OR actual_date<DATE '1900-01-01' OR actual_date>business_date THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OWNER_MONEY_DATE_KIND_REQUIRED';END IF;
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id','',true);
 PERFORM f.id FROM crest_private.finance_controls f WHERE f.business_id=business FOR SHARE;IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_NOT_READY';END IF;
 result:=crest_private.owner_money_history_v2(business,root_kind,root_id,actual_date,before_commit,before_event);
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);RETURN result;
END $read$;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_owner_money_history_v2(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,date,text,uuid,bigint,bigint) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
