-- HELD150. Derived disclosure inventory; no close or control waiver.
RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.read_fictional_period_close_work_disclosures(
 credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,
 period uuid,generation bigint
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $disclosures$
DECLARE workflow jsonb;rows jsonb;body jsonb;approved boolean;
BEGIN
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id','',true);
 PERFORM f.id FROM crest_private.finance_controls f WHERE f.business_id=business FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_NOT_READY';END IF;
 workflow:=crest_commands.read_fictional_period_close_workflow_inventory($1,$2,$3,$4,$5,$6,$7,$8,$9,$10);
 WITH items AS MATERIALIZED(
  SELECT 'pending_draft'::text AS kind,(v->>'draftRevisionId')::uuid AS id,v AS snapshot FROM jsonb_array_elements(workflow->'pendingDrafts')v
  UNION ALL
  SELECT 'unbilled_work',(v->>'outcomeId')::uuid,(v-'pendingDraftIds')||jsonb_build_object('pendingDraftCount',jsonb_array_length(v->'pendingDraftIds')::text) FROM jsonb_array_elements(workflow->'unbilledWork')v
 ),latest AS MATERIALIZED(
  SELECT DISTINCT ON(o.result->>'itemKind',o.result->>'itemId')o.operation_id,o.result AS receipt FROM crest_private.operations o
  WHERE o.business_id=business AND o.command_type='finance.close_work_review.save' AND o.state='committed' AND o.result->>'periodId'=period::text
  ORDER BY o.result->>'itemKind',o.result->>'itemId',(o.result->>'reviewSequence')::bigint DESC
 ),joined AS MATERIALIZED(
  SELECT i.kind,i.id,l.operation_id,l.receipt,
   coalesce(l.operation_id IS NOT NULL AND l.receipt->>'operationId'=l.operation_id::text AND l.receipt->>'businessId'=business::text
   AND l.receipt->>'periodGeneration'=generation::text AND l.receipt->>'workflowSha256'=workflow->>'sourceSha256' AND l.receipt->'item'=i.snapshot,false) AS current_source
  FROM items i LEFT JOIN latest l ON(l.receipt->>'itemKind',l.receipt->>'itemId')=(i.kind,i.id::text)
 ) SELECT coalesce(jsonb_agg(jsonb_build_object('itemKind',j.kind,'itemId',j.id,'reviewOperationId',j.operation_id,'reviewSequence',coalesce(j.receipt->>'reviewSequence','0'),
  'decision',j.receipt->>'decision','sourceCurrent',j.current_source,'disclosureApproved',j.current_source AND j.receipt->>'decision'='disclose_for_qualified_close') ORDER BY j.kind COLLATE "C",j.id),'[]'::jsonb),
  coalesce(bool_and(j.current_source AND j.receipt->>'decision'='disclose_for_qualified_close'),true) INTO rows,approved FROM joined j;
 body:=jsonb_build_object('schemaVersion',1,'businessId',business,'periodId',period,'periodGeneration',generation::text,'startsOn',workflow->>'startsOn','throughOn',workflow->>'throughOn','timeZone',workflow->>'timeZone','periodState',workflow->>'periodState',
  'workflowSha256',workflow->>'sourceSha256','rows',rows,'workInventoryComplete',true,'qualifiedDisclosuresComplete',approved,'completeExceptionInventory',false,'lockAuthorized',false);
 IF octet_length(body::text)>10485760 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='CLOSE_WORK_DISCLOSURE_CAPACITY_REQUIRED';END IF;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 RETURN body||jsonb_build_object('sourceSha256',encode(sha256(convert_to(body::text,'UTF8')),'hex'));
END $disclosures$;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_period_close_work_disclosures(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
