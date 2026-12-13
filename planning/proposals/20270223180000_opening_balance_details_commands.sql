-- HELD nonposting command workspace. Apply only after storage, integrity,
-- per-kind validation and authoritative context parts. No source adoption.
SET LOCAL ROLE crest_schema_owner;
CREATE FUNCTION crest_commands.read_fictional_opening_balance_details_context(
 credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,
 business uuid,epoch uuid,worksheet bigint
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $context$
DECLARE parent crest.opening_worksheet_revisions; accounts jsonb;
BEGIN
 PERFORM set_config('crest.business_id','',true),set_config('crest.actor_id','',true),set_config('crest.operation_id','',true);
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 IF worksheet IS NULL OR worksheet<1 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OPENING_BALANCE_DETAILS_REVIEW_REQUIRED'; END IF;
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true);
 PERFORM f.id FROM crest_private.finance_controls f WHERE f.business_id=business FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='FINANCE_ACCOUNT_SETUP_REQUIRED'; END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 SELECT * INTO parent FROM crest.opening_worksheet_revisions w WHERE w.business_id=business ORDER BY w.revision DESC LIMIT 1;
 IF parent.revision IS DISTINCT FROM worksheet THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='OPENING_WORKSHEET_REVISION_CONFLICT'; END IF;
 SELECT coalesce(jsonb_agg(jsonb_build_object('schemaVersion',1,'id',a.id,'currency',a.currency,
  'version',a.account_version::text,'name',a.name,'active',a.active,'code',a.code,'accountType',a.account_type,
  'normalSide',a.normal_side,'controlKind',a.control_kind,'reportRole',a.report_role) ORDER BY a.code,a.id),'[]') INTO accounts
 FROM(SELECT a.*,v.version account_version,v.name,v.active FROM crest.accounts a JOIN LATERAL(
   SELECT v.version,v.name,v.active FROM crest.account_versions v WHERE v.business_id=a.business_id AND v.account_id=a.id ORDER BY v.version DESC LIMIT 1
  ) v ON true WHERE a.business_id=business ORDER BY a.code,a.id LIMIT 2049) a;
 IF jsonb_array_length(accounts)>2048 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='OPENING_BALANCE_DETAILS_ACCOUNT_LIMIT'; END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 RETURN jsonb_build_object('schemaVersion',1,'businessId',business,'worksheetRevisionId',parent.id,'worksheetRevision',parent.revision::text,
  'cutoverOn',to_char(parent.cutover_on,'YYYY-MM-DD'),'cutoverAt',to_char(parent.cutover_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),'accounts',accounts);
END $context$;
DO $policies$
DECLARE relation_name text;
BEGIN
 FOREACH relation_name IN ARRAY ARRAY['opening_balance_details_origins','opening_balance_details_items',
  'opening_balance_details_schedule_revisions','opening_balance_details_item_revisions'] LOOP
  EXECUTE format('GRANT SELECT,INSERT ON crest.%I TO crest_finance_account_owner',relation_name);
  EXECUTE format('CREATE POLICY %I ON crest.%I FOR SELECT TO crest_finance_account_owner USING(business_id=nullif(current_setting(''crest.business_id'',true),'''')::uuid)',relation_name||'_read',relation_name);
  EXECUTE format('CREATE POLICY %I ON crest.%I FOR INSERT TO crest_finance_account_owner WITH CHECK(business_id=nullif(current_setting(''crest.business_id'',true),'''')::uuid AND recorded_by=nullif(current_setting(''crest.actor_id'',true),'''')::uuid AND operation_id=nullif(current_setting(''crest.operation_id'',true),'''')::uuid)',relation_name||'_append',relation_name);
 END LOOP;
END $policies$;
CREATE POLICY opening_balance_details_operation_read ON crest_private.operations FOR SELECT TO crest_finance_account_owner
 USING(business_id=nullif(current_setting('crest.business_id',true),'')::uuid
  AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid
  AND command_type IN ('finance.opening_balance_details.save','finance.opening_balance_details.retire'));
CREATE POLICY opening_balance_details_operation_claim ON crest_private.operations FOR INSERT TO crest_finance_account_owner
 WITH CHECK(business_id=nullif(current_setting('crest.business_id',true),'')::uuid
  AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND created_by=actor_id
  AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid
  AND command_type IN ('finance.opening_balance_details.save','finance.opening_balance_details.retire')
  AND schema_version=1 AND state='pending' AND origin='manual' AND import_row_id IS NULL);
CREATE POLICY opening_balance_details_operation_finish ON crest_private.operations FOR UPDATE TO crest_finance_account_owner
 USING(business_id=nullif(current_setting('crest.business_id',true),'')::uuid
  AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid
  AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid
  AND command_type IN ('finance.opening_balance_details.save','finance.opening_balance_details.retire') AND state='pending')
 WITH CHECK(business_id=nullif(current_setting('crest.business_id',true),'')::uuid
  AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid
  AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid
  AND command_type IN ('finance.opening_balance_details.save','finance.opening_balance_details.retire') AND state='committed');
CREATE POLICY opening_balance_details_audit_append ON crest_private.audit_events FOR INSERT TO crest_finance_account_owner
 WITH CHECK(business_id=nullif(current_setting('crest.business_id',true),'')::uuid
  AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND created_by=actor_id
  AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid
  AND entity_kind='opening_balance_details_schedule_revisions' AND action='review' AND reason IS NOT NULL
  AND origin='manual' AND import_row_id IS NULL);
CREATE POLICY opening_balance_details_retire_audit ON crest_private.audit_events FOR INSERT TO crest_finance_account_owner
 WITH CHECK(business_id=nullif(current_setting('crest.business_id',true),'')::uuid
  AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND created_by=actor_id
  AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid
  AND entity_kind='operations' AND entity_version=1 AND action='retire' AND reason IS NOT NULL
  AND origin='manual' AND import_row_id IS NULL
  AND EXISTS(SELECT FROM crest_private.operations o WHERE o.business_id=audit_events.business_id
   AND o.id=audit_events.entity_id AND o.operation_id=audit_events.operation_id AND o.actor_id=audit_events.actor_id
   AND o.command_type='finance.opening_balance_details.retire' AND o.state='pending'));

CREATE FUNCTION crest_commands.save_fictional_opening_balance_details_schedule(
 credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,
 business uuid,epoch uuid,operation uuid,worksheet_revision bigint,expected_revision bigint,evidence_body jsonb
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $save$
DECLARE parent crest.opening_worksheet_revisions; previous crest.opening_balance_details_schedule_revisions;
 stored crest.opening_balance_details_schedule_revisions; existing crest_private.operations; operation_row uuid;
 receipt jsonb; digest text; item jsonb; item_detail jsonb; resolved_origin_id uuid; item_sequence integer:=0;
BEGIN
 PERFORM set_config('crest.business_id','',true),set_config('crest.actor_id','',true),set_config('crest.operation_id','',true);
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 IF operation IS NULL OR worksheet_revision IS NULL OR worksheet_revision<1 OR expected_revision IS NULL
  OR expected_revision NOT BETWEEN 0 AND 9223372036854775806 OR jsonb_typeof(evidence_body) IS DISTINCT FROM 'object'
  OR octet_length(evidence_body::text)>4194304 THEN
  RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OPENING_BALANCE_DETAILS_REVIEW_REQUIRED'; END IF;
 PERFORM crest_private.validate_opening_balance_details(evidence_body);
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id',operation::text,true);
 digest:=encode(sha256(convert_to(jsonb_build_array('finance.opening_balance_details.save',1,business,actor,epoch,
  worksheet_revision::text,expected_revision::text,evidence_body)::text,'UTF8')),'hex');
 INSERT INTO crest_private.operations(business_id,operation_id,actor_id,command_type,schema_version,recovery_epoch,payload_hash,created_by,origin)
 VALUES(business,operation,actor,'finance.opening_balance_details.save',1,epoch,digest,actor,'manual')
 ON CONFLICT(business_id,operation_id) DO NOTHING RETURNING id INTO operation_row;
 IF operation_row IS NULL THEN
  SELECT * INTO existing FROM crest_private.operations o WHERE o.business_id=business AND o.operation_id=operation AND o.actor_id=actor
   AND o.command_type IN('finance.opening_balance_details.save','finance.opening_balance_details.retire') AND o.state='committed';
  IF existing.command_type='finance.opening_balance_details.retire' THEN
   PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
   RETURN CASE WHEN existing.result->>'originalEpoch'=epoch::text THEN jsonb_build_object('state','retired') ELSE jsonb_build_object('state','conflict','reason','operation') END;
  END IF;
  IF NOT FOUND OR (existing.recovery_epoch,existing.payload_hash) IS DISTINCT FROM (epoch,digest) THEN
   RETURN jsonb_build_object('state','conflict','reason','operation'); END IF;
  PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
  RETURN jsonb_build_object('state','committed','receipt',existing.result);
 END IF;
 PERFORM f.id FROM crest_private.finance_controls f WHERE f.business_id=business FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='FINANCE_ACCOUNT_SETUP_REQUIRED'; END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 SELECT * INTO parent FROM crest.opening_worksheet_revisions w WHERE w.business_id=business ORDER BY w.revision DESC LIMIT 1;
 IF parent.revision IS DISTINCT FROM worksheet_revision THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='OPENING_WORKSHEET_REVISION_CONFLICT'; END IF;
 SELECT * INTO previous FROM crest.opening_balance_details_schedule_revisions p WHERE p.business_id=business AND p.worksheet_revision_id=parent.id ORDER BY p.revision DESC LIMIT 1;
 IF coalesce(previous.revision,0)<>expected_revision THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='OPENING_BALANCE_DETAILS_REVISION_CONFLICT'; END IF;
 PERFORM crest_private.resolve_opening_balance_details(business,parent.id,evidence_body);
 FOR item IN SELECT value FROM jsonb_array_elements(evidence_body->'items') LOOP
  item_detail:=item->'detail';
  INSERT INTO crest.opening_balance_details_origins(id,business_id,source_namespace,external_id,operation_id,recorded_by)
   VALUES(gen_random_uuid(),business,item->>'sourceNamespace',item->>'externalId',operation,actor)
   ON CONFLICT(business_id,source_namespace,external_id) DO NOTHING;
  SELECT o.id INTO STRICT resolved_origin_id FROM crest.opening_balance_details_origins o WHERE o.business_id=business AND o.source_namespace=item->>'sourceNamespace' AND o.external_id=item->>'externalId';
  INSERT INTO crest.opening_balance_details_items(id,business_id,origin_id,source_kind,asset_id,owner_id,channel_id,cost_item_id,operation_id,recorded_by)
   VALUES((item->>'itemId')::uuid,business,resolved_origin_id,item->>'kind',(item_detail->>'assetId')::uuid,(item_detail->>'ownerId')::uuid,
    (item_detail->>'channelId')::uuid,(item_detail->>'costItemId')::uuid,operation,actor) ON CONFLICT(business_id,id) DO NOTHING;
  IF NOT EXISTS(SELECT FROM crest.opening_balance_details_items i WHERE i.business_id=business AND i.id=(item->>'itemId')::uuid
   AND (i.origin_id,i.source_kind,i.asset_id,i.owner_id,i.channel_id,i.cost_item_id) IS NOT DISTINCT FROM
    (resolved_origin_id,item->>'kind',(item_detail->>'assetId')::uuid,(item_detail->>'ownerId')::uuid,(item_detail->>'channelId')::uuid,(item_detail->>'costItemId')::uuid)) THEN
   RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='OPENING_BALANCE_DETAILS_ITEM_IDENTITY_CONFLICT'; END IF;
 END LOOP;
 INSERT INTO crest.opening_balance_details_schedule_revisions(business_id,worksheet_revision_id,revision,operation_id,audit_event_id,recorded_by,evidence,evidence_sha256)
 VALUES(business,parent.id,expected_revision+1,operation,gen_random_uuid(),actor,evidence_body,encode(sha256(convert_to(evidence_body::text,'UTF8')),'hex')) RETURNING * INTO stored;
 FOR item IN SELECT value FROM jsonb_array_elements(evidence_body->'items') LOOP
  item_sequence:=item_sequence+1;
  SELECT i.origin_id INTO STRICT resolved_origin_id FROM crest.opening_balance_details_items i WHERE i.business_id=business AND i.id=(item->>'itemId')::uuid;
  INSERT INTO crest.opening_balance_details_item_revisions(business_id,schedule_revision_id,item_id,origin_id,source_kind,sequence,account_id,account_version,amount_cents,evidence,detail,operation_id,recorded_by)
   VALUES(business,stored.id,(item->>'itemId')::uuid,resolved_origin_id,item->>'kind',item_sequence,(item->>'accountId')::uuid,(item->>'accountVersion')::bigint,
    (item->>'amountCents')::bigint,item->'evidence',item->'detail',operation,actor);
 END LOOP;
 receipt:=crest_private.opening_balance_details_receipt(stored);
 INSERT INTO crest_private.audit_events(id,business_id,operation_id,actor_id,created_by,entity_kind,entity_id,entity_version,action,reason,delta,origin)
 VALUES(stored.audit_event_id,business,operation,actor,actor,'opening_balance_details_schedule_revisions',stored.id,stored.revision,
  'review',evidence_body->>'reason',jsonb_build_object('schemaVersion',1,'before',CASE WHEN previous.id IS NOT NULL THEN crest_private.opening_balance_details_receipt(previous) END,'after',receipt),'manual');
 UPDATE crest_private.operations o SET state='committed',result_schema_version=1,result=receipt WHERE o.business_id=business AND o.operation_id=operation;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 RETURN jsonb_build_object('state','committed','receipt',receipt);
END $save$;

CREATE FUNCTION crest_commands.lookup_fictional_opening_balance_details_save(
 credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,
 business uuid,review_epoch uuid,operation uuid,original_epoch uuid
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $lookup$
DECLARE existing crest_private.operations;
BEGIN
 PERFORM set_config('crest.business_id','',true),set_config('crest.actor_id','',true),set_config('crest.operation_id','',true);
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 IF operation IS NULL OR original_epoch IS NULL THEN
  RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OPENING_BALANCE_DETAILS_EVIDENCE_REQUIRED';
 END IF;
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true);
 SELECT * INTO existing FROM crest_private.operations o
  WHERE o.business_id=business AND o.operation_id=operation AND o.actor_id=actor
   AND o.command_type IN ('finance.opening_balance_details.save','finance.opening_balance_details.retire') AND o.state='committed';
 IF NOT FOUND THEN RETURN jsonb_build_object('state',CASE WHEN original_epoch=review_epoch THEN 'absent' ELSE 'review_required' END); END IF;
 IF existing.command_type='finance.opening_balance_details.retire' THEN
  RETURN CASE WHEN existing.result->>'originalEpoch'=original_epoch::text THEN jsonb_build_object('state','retired')
   ELSE jsonb_build_object('state','conflict','reason','operation') END;
 END IF;
 IF existing.recovery_epoch<>original_epoch THEN RETURN jsonb_build_object('state','conflict','reason','operation'); END IF;
 RETURN jsonb_build_object('state','committed','receipt',existing.result);
END $lookup$;

CREATE FUNCTION crest_commands.retire_fictional_opening_balance_details_save(
 credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,
 business uuid,review_epoch uuid,operation uuid,original_epoch uuid,reason text
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $retire$
DECLARE claimed uuid; event_id uuid:=gen_random_uuid(); decision jsonb; digest text; existing_result jsonb;
BEGIN
 PERFORM set_config('crest.business_id','',true),set_config('crest.actor_id','',true),set_config('crest.operation_id','',true);
 PERFORM crest_commands.lock_financial_retirement_authority($1,$2,$3,$4,$5,$6,$7,$8,$9);
 IF operation IS NULL OR original_epoch IS NULL OR NOT crest_private.opening_worksheet_note(to_jsonb(reason))
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OPENING_BALANCE_DETAILS_EVIDENCE_REQUIRED'; END IF;
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),
  set_config('crest.operation_id',operation::text,true);
 decision:=jsonb_build_object('schemaVersion',1,'state','retired','businessId',business,
  'operationId',operation,'originalEpoch',original_epoch,'auditEventId',event_id,'reviewEpoch',review_epoch);
 digest:=encode(sha256(convert_to(jsonb_build_array('finance.opening_balance_details.retire',actor,decision,reason)::text,'UTF8')),'hex');
 INSERT INTO crest_private.operations(business_id,operation_id,actor_id,command_type,schema_version,recovery_epoch,payload_hash,created_by,origin)
 VALUES(business,operation,actor,'finance.opening_balance_details.retire',1,review_epoch,digest,actor,'manual')
 ON CONFLICT(business_id,operation_id) DO NOTHING RETURNING id INTO claimed;
 IF claimed IS NULL THEN
  existing_result:=crest_commands.lookup_fictional_opening_balance_details_save($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11);
  IF existing_result->>'state' IN ('absent','review_required') THEN
   RETURN jsonb_build_object('state','conflict','reason','operation');
  END IF;
  RETURN existing_result;
 END IF;
 INSERT INTO crest_private.audit_events(id,business_id,operation_id,actor_id,created_by,entity_kind,entity_id,entity_version,action,reason,delta,origin)
 VALUES(event_id,business,operation,actor,actor,'operations',claimed,1,'retire',reason,
  jsonb_build_object('schemaVersion',1,'before',NULL,'after',decision),'manual');
 UPDATE crest_private.operations o SET state='committed',result_schema_version=1,result=decision
  WHERE o.business_id=business AND o.operation_id=operation;
 PERFORM crest_commands.finish_financial_retirement_activity($1,$2,$3,$4,$5,$6,$7,$8,$9,$10);
 RETURN jsonb_build_object('state','retired');
END $retire$;

CREATE FUNCTION crest_commands.read_fictional_opening_balance_details_schedule(
 credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,
 business uuid,epoch uuid,worksheet bigint
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $read$
DECLARE parent_id uuid; saved crest.opening_balance_details_schedule_revisions;
BEGIN
 PERFORM set_config('crest.business_id','',true),set_config('crest.actor_id','',true),set_config('crest.operation_id','',true);
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true);
 SELECT id INTO parent_id FROM crest.opening_worksheet_revisions w WHERE w.business_id=business AND w.revision=worksheet;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OPENING_WORKSHEET_REVISION_CONFLICT'; END IF;
 SELECT * INTO saved FROM crest.opening_balance_details_schedule_revisions r
  WHERE r.business_id=business AND r.worksheet_revision_id=parent_id ORDER BY r.revision DESC LIMIT 1;
 RETURN jsonb_build_object('schemaVersion',1,'businessId',business,'worksheetRevisionId',parent_id,
  'schedule',CASE WHEN saved.id IS NOT NULL THEN crest_private.opening_balance_details_view(saved) END);
END $read$;

CREATE FUNCTION crest_commands.read_fictional_opening_balance_details_revision(
 credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,
 business uuid,epoch uuid,worksheet bigint,schedule_revision bigint
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $revision$
DECLARE parent_id uuid; saved crest.opening_balance_details_schedule_revisions;
BEGIN
 PERFORM set_config('crest.business_id','',true),set_config('crest.actor_id','',true),set_config('crest.operation_id','',true);
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 IF worksheet IS NULL OR worksheet<1 OR schedule_revision IS NULL OR schedule_revision<1 THEN
  RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OPENING_BALANCE_DETAILS_REVIEW_REQUIRED'; END IF;
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true);
 SELECT w.id INTO parent_id FROM crest.opening_worksheet_revisions w WHERE w.business_id=business AND w.revision=worksheet;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OPENING_WORKSHEET_REVISION_CONFLICT'; END IF;
 SELECT * INTO saved FROM crest.opening_balance_details_schedule_revisions s WHERE s.business_id=business AND s.worksheet_revision_id=parent_id AND s.revision=schedule_revision;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OPENING_BALANCE_DETAILS_REVISION_CONFLICT'; END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 RETURN crest_private.opening_balance_details_view(saved);
END $revision$;

CREATE FUNCTION crest_commands.read_fictional_opening_balance_details_history(
 credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,
 business uuid,epoch uuid,worksheet bigint,before_revision bigint,page_size integer
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $history$
DECLARE parent_id uuid; rows jsonb; more boolean;
BEGIN
 PERFORM set_config('crest.business_id','',true),set_config('crest.actor_id','',true),set_config('crest.operation_id','',true);
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 IF worksheet IS NULL OR worksheet<1 OR before_revision IS NOT NULL AND before_revision<1
  OR page_size IS NULL OR page_size NOT BETWEEN 1 AND 50 THEN
  RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OPENING_BALANCE_DETAILS_REVIEW_REQUIRED'; END IF;
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true);
 SELECT w.id INTO parent_id FROM crest.opening_worksheet_revisions w WHERE w.business_id=business AND w.revision=worksheet;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OPENING_WORKSHEET_REVISION_CONFLICT'; END IF;
 SELECT coalesce(jsonb_agg(crest_private.opening_balance_details_receipt(r::crest.opening_balance_details_schedule_revisions) ORDER BY r.revision DESC),'[]') INTO rows
 FROM(SELECT s.* FROM crest.opening_balance_details_schedule_revisions s
  WHERE s.business_id=business AND s.worksheet_revision_id=parent_id AND (before_revision IS NULL OR s.revision<before_revision)
  ORDER BY s.revision DESC LIMIT page_size) r;
 SELECT count(*)>page_size INTO more FROM(SELECT s.revision FROM crest.opening_balance_details_schedule_revisions s
  WHERE s.business_id=business AND s.worksheet_revision_id=parent_id AND (before_revision IS NULL OR s.revision<before_revision)
  ORDER BY s.revision DESC LIMIT page_size+1) r;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 RETURN jsonb_build_object('schemaVersion',1,'businessId',business,'worksheetRevisionId',parent_id,'rows',rows,'hasMore',more);
END $history$;
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
ALTER FUNCTION crest_private.resolve_opening_balance_details(uuid,uuid,jsonb) OWNER TO crest_finance_integrity_owner;
ALTER FUNCTION crest_private.resolve_opening_balance_details(uuid,uuid,jsonb) SECURITY DEFINER;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
GRANT EXECUTE ON FUNCTION crest_private.resolve_opening_balance_details(uuid,uuid,jsonb) TO crest_finance_account_owner;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
ALTER FUNCTION crest_commands.read_fictional_opening_balance_details_context(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint) OWNER TO crest_finance_account_owner;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_opening_balance_details_context(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.read_fictional_opening_balance_details_context(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint) TO crest_finance_preview;
ALTER FUNCTION crest_commands.read_fictional_opening_balance_details_revision(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint,bigint) OWNER TO crest_finance_account_owner;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_opening_balance_details_revision(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint,bigint) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.read_fictional_opening_balance_details_revision(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint,bigint) TO crest_finance_preview;
ALTER FUNCTION crest_commands.save_fictional_opening_balance_details_schedule(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,bigint,bigint,jsonb) OWNER TO crest_finance_account_owner;
REVOKE ALL ON FUNCTION crest_commands.save_fictional_opening_balance_details_schedule(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,bigint,bigint,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.save_fictional_opening_balance_details_schedule(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,bigint,bigint,jsonb) TO crest_finance_preview;
ALTER FUNCTION crest_commands.lookup_fictional_opening_balance_details_save(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid) OWNER TO crest_finance_account_owner;
REVOKE ALL ON FUNCTION crest_commands.lookup_fictional_opening_balance_details_save(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.lookup_fictional_opening_balance_details_save(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid) TO crest_finance_preview;
ALTER FUNCTION crest_commands.retire_fictional_opening_balance_details_save(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,text) OWNER TO crest_finance_account_owner;
REVOKE ALL ON FUNCTION crest_commands.retire_fictional_opening_balance_details_save(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.retire_fictional_opening_balance_details_save(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,text) TO crest_finance_preview;
ALTER FUNCTION crest_commands.read_fictional_opening_balance_details_schedule(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint) OWNER TO crest_finance_account_owner;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_opening_balance_details_schedule(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.read_fictional_opening_balance_details_schedule(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint) TO crest_finance_preview;
ALTER FUNCTION crest_commands.read_fictional_opening_balance_details_history(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint,bigint,integer) OWNER TO crest_finance_account_owner;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_opening_balance_details_history(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint,bigint,integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.read_fictional_opening_balance_details_history(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint,bigint,integer) TO crest_finance_preview;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
