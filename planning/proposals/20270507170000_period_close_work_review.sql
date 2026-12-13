-- HELD150. Immutable per-item review only; no closing or financial posting.
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
CREATE POLICY close_work_review_read ON crest_private.operations FOR SELECT TO crest_finance_account_owner
 USING(command_type IN('finance.close_work_review.save','finance.close_work_review.retire') AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid);
CREATE POLICY close_work_review_claim ON crest_private.operations FOR INSERT TO crest_finance_account_owner
 WITH CHECK(command_type IN('finance.close_work_review.save','finance.close_work_review.retire') AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND created_by=actor_id AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND schema_version=1 AND state='pending' AND origin='manual' AND import_row_id IS NULL);
CREATE POLICY close_work_review_finish ON crest_private.operations FOR UPDATE TO crest_finance_account_owner
 USING(command_type IN('finance.close_work_review.save','finance.close_work_review.retire') AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND state='pending')
 WITH CHECK(command_type IN('finance.close_work_review.save','finance.close_work_review.retire') AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND state='committed');
CREATE POLICY close_work_review_integrity ON crest_private.operations FOR SELECT TO crest_finance_integrity_owner USING(command_type IN('finance.close_work_review.save','finance.close_work_review.retire'));
CREATE POLICY close_work_review_audit_append ON crest_private.audit_events FOR INSERT TO crest_finance_account_owner
 WITH CHECK(entity_kind='operations' AND action IN('review','retire') AND entity_version=1 AND reason IS NOT NULL AND business_id=nullif(current_setting('crest.business_id',true),'')::uuid AND actor_id=nullif(current_setting('crest.actor_id',true),'')::uuid AND created_by=actor_id AND operation_id=nullif(current_setting('crest.operation_id',true),'')::uuid AND origin='manual' AND import_row_id IS NULL
 AND EXISTS(SELECT FROM crest_private.operations o WHERE o.business_id=audit_events.business_id AND o.id=audit_events.entity_id AND o.operation_id=audit_events.operation_id AND o.state='pending' AND o.command_type=CASE WHEN action='review' THEN 'finance.close_work_review.save' ELSE 'finance.close_work_review.retire' END));
CREATE POLICY close_work_review_audit_integrity ON crest_private.audit_events FOR SELECT TO crest_finance_integrity_owner
 USING(entity_kind='operations' AND EXISTS(SELECT FROM crest_private.operations o WHERE o.business_id=audit_events.business_id AND o.id=audit_events.entity_id AND o.operation_id=audit_events.operation_id AND o.command_type IN('finance.close_work_review.save','finance.close_work_review.retire')));
CREATE INDEX close_work_review_head ON crest_private.operations(business_id,(result->>'periodId'),(result->>'itemKind'),(result->>'itemId'),((result->>'reviewSequence')::bigint) DESC)
 WHERE command_type='finance.close_work_review.save' AND state='committed';
RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.save_fictional_period_close_work_review(
 credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,
 epoch uuid,operation uuid,body jsonb
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $save$
DECLARE digest text;claimed uuid;existing crest_private.operations;workflow jsonb;item jsonb;prior jsonb;sequence bigint;receipt jsonb;audit_id uuid:=gen_random_uuid();recorded timestamptz;auth jsonb;
BEGIN
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 IF operation IS NULL OR jsonb_typeof(body) IS DISTINCT FROM 'object' OR octet_length(body::text)>16384
  OR NOT body?&ARRAY['periodId','periodGeneration','workflowSha256','itemKind','itemId','decision','reason','evidence','expectedPreviousOperationId']
  OR body-ARRAY['periodId','periodGeneration','workflowSha256','itemKind','itemId','decision','reason','evidence','expectedPreviousOperationId']<>'{}'
  OR jsonb_typeof(body->'periodId') IS DISTINCT FROM 'string' OR jsonb_typeof(body->'itemId') IS DISTINCT FROM 'string'
  OR (body->>'periodId')!~'^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$' OR (body->>'itemId')!~'^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$'
  OR jsonb_typeof(body->'periodGeneration') IS DISTINCT FROM 'string' OR (body->>'periodGeneration')!~'^(0|[1-9][0-9]{0,18})$' OR (body->>'periodGeneration')::numeric>9223372036854775806
  OR jsonb_typeof(body->'workflowSha256') IS DISTINCT FROM 'string' OR (body->>'workflowSha256')!~'^[a-f0-9]{64}$'
  OR body->>'itemKind' IS NULL OR body->>'itemKind' NOT IN('pending_draft','unbilled_work','balance_account') OR body->>'decision' IS NULL OR body->>'decision' NOT IN('reviewed','disclose_for_qualified_close','verified','needs_review') OR (CASE WHEN body->>'itemKind'='balance_account' THEN body->>'decision' NOT IN('verified','needs_review') ELSE body->>'decision' NOT IN('reviewed','disclose_for_qualified_close') END)
  OR crest_private.opening_worksheet_note(body->'reason') IS NOT TRUE OR crest_private.opening_worksheet_document(body->'evidence') IS NOT TRUE
  OR(body->'expectedPreviousOperationId'<>'null'::jsonb AND(jsonb_typeof(body->'expectedPreviousOperationId') IS DISTINCT FROM 'string' OR (body->>'expectedPreviousOperationId')!~'^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$'))
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CLOSE_WORK_REVIEW_REQUIRED';END IF;
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id',operation::text,true);
 digest:=encode(sha256(convert_to(jsonb_build_array('finance.close_work_review.save',1,business,actor,epoch,body)::text,'UTF8')),'hex');
 INSERT INTO crest_private.operations(business_id,operation_id,actor_id,command_type,schema_version,recovery_epoch,payload_hash,created_by,origin)
 VALUES(business,operation,actor,'finance.close_work_review.save',1,epoch,digest,actor,'manual') ON CONFLICT(business_id,operation_id) DO NOTHING RETURNING id INTO claimed;
 IF claimed IS NULL THEN
  SELECT * INTO existing FROM crest_private.operations o WHERE(o.business_id,o.operation_id,o.actor_id)=(business,operation,actor) AND o.command_type='finance.close_work_review.save' AND o.state='committed';
  IF NOT FOUND OR(existing.recovery_epoch,existing.payload_hash) IS DISTINCT FROM(epoch,digest) THEN RETURN jsonb_build_object('state','conflict','reason','operation');END IF;
  PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);RETURN jsonb_build_object('state','committed','receipt',existing.result);
 END IF;
 PERFORM f.id FROM crest_private.finance_controls f WHERE f.business_id=business FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_NOT_READY';END IF;
 IF body->>'itemKind'='balance_account' THEN workflow:=crest_commands.read_fictional_period_close_balance_controls_v3($1,$2,$3,$4,$5,$6,$7,$8,(body->>'periodId')::uuid,(body->>'periodGeneration')::bigint);ELSE workflow:=crest_commands.read_fictional_period_close_workflow_inventory($1,$2,$3,$4,$5,$6,$7,$8,(body->>'periodId')::uuid,(body->>'periodGeneration')::bigint);END IF;
 auth:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 -- Source readers clear their operation scope; restore this pending claim before its audit.
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id',operation::text,true);
 IF workflow->>'periodState'<>'open' OR (workflow->>'startsOn')::date>(clock_timestamp() AT TIME ZONE(auth->>'timezone'))::date OR workflow->>'sourceSha256' IS DISTINCT FROM body->>'workflowSha256'
 THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='CLOSE_WORK_SOURCE_CONFLICT';END IF;
 IF body->>'itemKind'='balance_account' THEN SELECT jsonb_build_object('accountId',value->>'accountId','code',value->>'code','name',value->>'name','accountType',value->>'accountType','normalSide',value->>'normalSide','controlKind',value->'controlKind','reportRole',value->>'reportRole','requirement',value->>'requirement','bookCents',value->>'bookCents','sourceState',value->>'sourceState','asOfOn',workflow->>'asOfOn') INTO item FROM jsonb_array_elements(workflow->'rows') WHERE value->>'accountId'=body->>'itemId' AND value->>'requirement' IN('debt_and_other_liabilities','tax_classification','assets_and_prepaids','transit');ELSE SELECT value INTO item FROM jsonb_array_elements(workflow->(CASE WHEN body->>'itemKind'='pending_draft' THEN 'pendingDrafts' ELSE 'unbilledWork' END)) WHERE value->>(CASE WHEN body->>'itemKind'='pending_draft' THEN 'draftRevisionId' ELSE 'outcomeId' END)=body->>'itemId';END IF;
 IF body->>'itemKind'='balance_account' AND body->>'decision'='verified' AND item->>'sourceState' NOT IN('matched','kernel_verified') THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLOSE_BALANCE_CONTROL_REQUIRED';END IF;
 IF item IS NULL THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='CLOSE_WORK_ITEM_REQUIRED';END IF;
 IF body->>'itemKind'='unbilled_work' THEN item:=(item-'pendingDraftIds')||jsonb_build_object('pendingDraftCount',jsonb_array_length(item->'pendingDraftIds')::text);END IF;
 SELECT o.result INTO prior FROM crest_private.operations o WHERE o.business_id=business AND o.command_type='finance.close_work_review.save' AND o.state='committed'
  AND(o.result->>'periodId',o.result->>'itemKind',o.result->>'itemId')=(body->>'periodId',body->>'itemKind',body->>'itemId') ORDER BY(o.result->>'reviewSequence')::bigint DESC LIMIT 1;
 IF prior->>'operationId' IS DISTINCT FROM body->>'expectedPreviousOperationId' THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='CLOSE_WORK_REVIEW_CONFLICT';END IF;
 sequence:=coalesce((prior->>'reviewSequence')::bigint,0)+1;recorded:=clock_timestamp();
 receipt:=jsonb_build_object('schemaVersion',1,'businessId',business,'operationId',operation,'recoveryEpoch',epoch,'periodId',body->>'periodId','periodGeneration',body->>'periodGeneration',
  'startsOn',workflow->>'startsOn','throughOn',workflow->>'throughOn','timeZone',workflow->>'timeZone','itemKind',body->>'itemKind','itemId',body->>'itemId','reviewSequence',sequence::text,'previousOperationId',body->'expectedPreviousOperationId','workflowSha256',body->>'workflowSha256','decision',body->>'decision',
  'item',item,'evidence',body->'evidence','reason',body->>'reason','auditEventId',audit_id,'recordedBy',actor,'recordedAt',to_char(recorded AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'));
 IF octet_length(receipt::text)>32768 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='CLOSE_WORK_REVIEW_CAPACITY_REQUIRED';END IF;
 INSERT INTO crest_private.audit_events(id,business_id,operation_id,actor_id,created_by,entity_kind,entity_id,entity_version,action,reason,delta,origin)
 VALUES(audit_id,business,operation,actor,actor,'operations',claimed,1,'review',body->>'reason',jsonb_build_object('schemaVersion',1,'before',NULL,'after',receipt),'manual');
 UPDATE crest_private.operations SET state='committed',result_schema_version=1,result=receipt WHERE(business_id,operation_id)=(business,operation);
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 RETURN jsonb_build_object('state','committed','receipt',receipt);
END $save$;
CREATE FUNCTION crest_commands.lookup_fictional_period_close_work_review(
 credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,
 review_epoch uuid,operation uuid,original_epoch uuid,period uuid,kind text,item uuid
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $lookup$
DECLARE saved crest_private.operations;result jsonb;
BEGIN
 IF operation IS NULL OR original_epoch IS NULL OR period IS NULL OR item IS NULL OR kind IS NULL OR kind NOT IN('pending_draft','unbilled_work','balance_account') THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CLOSE_WORK_ORIGINAL_REQUIRED';END IF;
 PERFORM crest_commands.lock_financial_retirement_authority($1,$2,$3,$4,$5,$6,$7,$8,$9);
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id',operation::text,true);
 SELECT * INTO saved FROM crest_private.operations o WHERE(o.business_id,o.operation_id,o.actor_id)=(business,operation,actor) AND o.state='committed';
 IF NOT FOUND THEN result:=jsonb_build_object('state',CASE WHEN original_epoch=review_epoch THEN 'absent' ELSE 'review_required' END);
 ELSIF(saved.result->>'periodId',saved.result->>'itemKind',saved.result->>'itemId') IS DISTINCT FROM(period::text,kind,item::text) THEN result:=jsonb_build_object('state','conflict','reason','operation');
 ELSIF saved.command_type='finance.close_work_review.retire' AND saved.result->>'originalEpoch'=original_epoch::text THEN result:=jsonb_build_object('state','retired','receipt',saved.result);
 ELSIF saved.command_type='finance.close_work_review.save' AND saved.recovery_epoch=original_epoch THEN result:=jsonb_build_object('state','committed','receipt',saved.result);
 ELSE result:=jsonb_build_object('state','conflict','reason','operation');END IF;
 PERFORM crest_commands.lock_financial_retirement_authority($1,$2,$3,$4,$5,$6,$7,$8,$9);RETURN result;
END $lookup$;
CREATE FUNCTION crest_commands.retire_fictional_period_close_work_review(
 credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,
 review_epoch uuid,operation uuid,original_epoch uuid,period uuid,kind text,item uuid,reason text
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $retire$
DECLARE claimed uuid;audit_id uuid:=gen_random_uuid();receipt jsonb;digest text;result jsonb;
BEGIN
 PERFORM crest_commands.lock_financial_retirement_authority($1,$2,$3,$4,$5,$6,$7,$8,$9);
 IF operation IS NULL OR original_epoch IS NULL OR period IS NULL OR item IS NULL OR kind IS NULL OR kind NOT IN('pending_draft','unbilled_work','balance_account') OR crest_private.business_transfer_text(to_jsonb(reason),1000) IS NOT TRUE THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CLOSE_WORK_ORIGINAL_REQUIRED';END IF;
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id',operation::text,true);
 receipt:=jsonb_build_object('schemaVersion',1,'state','retired','businessId',business,'operationId',operation,'originalEpoch',original_epoch,'reviewEpoch',review_epoch,'periodId',period,'itemKind',kind,'itemId',item,'auditEventId',audit_id);
 digest:=encode(sha256(convert_to(jsonb_build_array('finance.close_work_review.retire',1,business,actor,receipt,reason)::text,'UTF8')),'hex');
 INSERT INTO crest_private.operations(business_id,operation_id,actor_id,command_type,schema_version,recovery_epoch,payload_hash,created_by,origin)
 VALUES(business,operation,actor,'finance.close_work_review.retire',1,review_epoch,digest,actor,'manual') ON CONFLICT(business_id,operation_id) DO NOTHING RETURNING id INTO claimed;
 IF claimed IS NULL THEN
  result:=crest_commands.lookup_fictional_period_close_work_review($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14);
  IF result->>'state' IN('absent','review_required') THEN RETURN jsonb_build_object('state','conflict','reason','operation');END IF;RETURN result;
 END IF;
 INSERT INTO crest_private.audit_events(id,business_id,operation_id,actor_id,created_by,entity_kind,entity_id,entity_version,action,reason,delta,origin)
 VALUES(audit_id,business,operation,actor,actor,'operations',claimed,1,'retire',reason,jsonb_build_object('schemaVersion',1,'before',NULL,'after',receipt),'manual');
 UPDATE crest_private.operations SET state='committed',result_schema_version=1,result=receipt WHERE(business_id,operation_id)=(business,operation);
 PERFORM crest_commands.finish_financial_retirement_activity($1,$2,$3,$4,$5,$6,$7,$8,$9,$10);RETURN jsonb_build_object('state','retired','receipt',receipt);
END $retire$;
CREATE FUNCTION crest_commands.read_fictional_period_close_work_review_history(
 credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,
 period uuid,generation bigint,kind text,item uuid,before_sequence bigint
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $history$
DECLARE workflow jsonb;current_item jsonb;latest bigint;head uuid;rows jsonb;more boolean;cursor bigint;result jsonb;
BEGIN
 IF item IS NULL OR kind IS NULL OR kind NOT IN('pending_draft','unbilled_work','balance_account') OR(before_sequence IS NOT NULL AND before_sequence<1) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CLOSE_WORK_HISTORY_REQUIRED';END IF;
 IF kind='balance_account' THEN workflow:=crest_commands.read_fictional_period_close_balance_controls_v3($1,$2,$3,$4,$5,$6,$7,$8,$9,$10);ELSE workflow:=crest_commands.read_fictional_period_close_workflow_inventory($1,$2,$3,$4,$5,$6,$7,$8,$9,$10);END IF;
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id','',true);
 IF kind='balance_account' THEN SELECT jsonb_build_object('accountId',value->>'accountId','code',value->>'code','name',value->>'name','accountType',value->>'accountType','normalSide',value->>'normalSide','controlKind',value->'controlKind','reportRole',value->>'reportRole','requirement',value->>'requirement','bookCents',value->>'bookCents','sourceState',value->>'sourceState','asOfOn',workflow->>'asOfOn') INTO current_item FROM jsonb_array_elements(workflow->'rows') WHERE value->>'accountId'=item::text AND value->>'requirement' IN('debt_and_other_liabilities','tax_classification','assets_and_prepaids','transit');ELSE SELECT value INTO current_item FROM jsonb_array_elements(workflow->(CASE WHEN kind='pending_draft' THEN 'pendingDrafts' ELSE 'unbilledWork' END)) WHERE value->>(CASE WHEN kind='pending_draft' THEN 'draftRevisionId' ELSE 'outcomeId' END)=item::text;END IF;
 IF kind='unbilled_work' AND current_item IS NOT NULL THEN current_item:=(current_item-'pendingDraftIds')||jsonb_build_object('pendingDraftCount',jsonb_array_length(current_item->'pendingDraftIds')::text);END IF;
 SELECT(o.result->>'reviewSequence')::bigint,o.operation_id INTO latest,head FROM crest_private.operations o WHERE o.business_id=business AND o.command_type='finance.close_work_review.save' AND o.state='committed'
  AND(o.result->>'periodId',o.result->>'itemKind',o.result->>'itemId')=(period::text,kind,item::text) ORDER BY(o.result->>'reviewSequence')::bigint DESC LIMIT 1;
 IF before_sequence IS NOT NULL AND(before_sequence>coalesce(latest,0) OR NOT EXISTS(SELECT FROM crest_private.operations o WHERE o.business_id=business AND o.command_type='finance.close_work_review.save' AND o.state='committed' AND(o.result->>'periodId',o.result->>'itemKind',o.result->>'itemId',o.result->>'reviewSequence')=(period::text,kind,item::text,before_sequence::text))) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CLOSE_WORK_HISTORY_REQUIRED';END IF;
 WITH selected AS MATERIALIZED(SELECT o.result FROM crest_private.operations o WHERE o.business_id=business AND o.command_type='finance.close_work_review.save' AND o.state='committed' AND(o.result->>'periodId',o.result->>'itemKind',o.result->>'itemId')=(period::text,kind,item::text) AND(before_sequence IS NULL OR(o.result->>'reviewSequence')::bigint<before_sequence) ORDER BY(o.result->>'reviewSequence')::bigint DESC LIMIT 26),
 listed AS MATERIALIZED(SELECT s.* FROM selected s ORDER BY(s.result->>'reviewSequence')::bigint DESC LIMIT 25)
 SELECT coalesce(jsonb_agg(jsonb_build_object('receipt',l.result,'sourceCurrent',current_item IS NOT NULL AND l.result->>'reviewSequence'=latest::text AND l.result->>'periodGeneration'=generation::text AND l.result->>'workflowSha256'=workflow->>'sourceSha256' AND l.result->'item'=current_item) ORDER BY(l.result->>'reviewSequence')::bigint DESC),'[]'::jsonb),
 (SELECT count(*)>25 FROM selected),min((l.result->>'reviewSequence')::bigint) INTO rows,more,cursor FROM listed l;
 result:=jsonb_build_object('schemaVersion',1,'businessId',business,'periodId',period,'periodGeneration',generation::text,'workflowSha256',workflow->>'sourceSha256','itemKind',kind,'itemId',item,'latestSequence',coalesce(latest,0)::text,'headOperationId',head,'currentItem',current_item,'rows',rows,'nextBeforeSequence',CASE WHEN more THEN cursor::text END,'completeExceptionInventory',false,'lockAuthorized',false);
 IF octet_length(result::text)>2097152 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='CLOSE_WORK_HISTORY_CAPACITY_REQUIRED';END IF;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);RETURN result;
END $history$;
REVOKE ALL ON FUNCTION crest_commands.save_fictional_period_close_work_review(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,jsonb),crest_commands.lookup_fictional_period_close_work_review(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,text,uuid),crest_commands.retire_fictional_period_close_work_review(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,text,uuid,text),crest_commands.read_fictional_period_close_work_review_history(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint,text,uuid,bigint) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
