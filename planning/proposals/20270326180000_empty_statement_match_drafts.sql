-- HELD version2 match drafts permit an explicit empty first review. A draft
-- remains nonposting and unapproved; actual row/source controls are unchanged.
SET LOCAL ROLE crest_schema_owner;
ALTER TABLE crest.statement_match_draft_revisions ADD COLUMN schema_version smallint NOT NULL DEFAULT 1 CHECK(schema_version IN(1,2));
DO $constraint$
DECLARE names text[];
BEGIN
 SELECT array_agg(c.conname) INTO names FROM pg_constraint c
 WHERE c.conrelid='crest.statement_match_draft_revisions'::regclass AND c.contype='c'
  AND pg_get_constraintdef(c.oid) LIKE '%jsonb_typeof(allocations)%' AND pg_get_constraintdef(c.oid) LIKE '%revision%';
 IF coalesce(cardinality(names),0)<>1 THEN RAISE EXCEPTION 'MATCH_DRAFT_ORIGINAL_CONSTRAINT_REQUIRED'; END IF;
 EXECUTE format('ALTER TABLE crest.statement_match_draft_revisions DROP CONSTRAINT %I',names[1]);
END $constraint$;
ALTER TABLE crest.statement_match_draft_revisions ADD CONSTRAINT statement_match_draft_versioned_allocations
 CHECK(jsonb_typeof(allocations)='array' AND jsonb_array_length(allocations)<=200 AND octet_length(allocations::text)<=30000
  AND(schema_version=2 OR revision>1 OR jsonb_array_length(allocations)>0));
CREATE OR REPLACE FUNCTION crest.statement_match_draft_receipt(r crest.statement_match_draft_revisions)
 RETURNS jsonb LANGUAGE sql STABLE SET search_path=pg_catalog,pg_temp AS $receipt$
 SELECT jsonb_build_object('schemaVersion',r.schema_version,'businessId',r.business_id,'statementId',r.statement_id,
  'revision',r.revision::text,'operationId',r.operation_id,'recordedBy',r.recorded_by,
  'recordedAt',to_char(r.recorded_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),
  'state','draft','movementFromOn',to_char(r.movement_from_on,'YYYY-MM-DD'),'reason',r.reason,'allocations',r.allocations);
$receipt$;
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.check_statement_match_draft_version() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $check$
BEGIN
 IF NOT EXISTS(SELECT FROM crest_private.operations o WHERE(o.business_id,o.operation_id,o.actor_id)=(NEW.business_id,NEW.operation_id,NEW.recorded_by)
  AND o.command_type='finance.statement_match_draft.save' AND o.state='committed' AND o.result_schema_version=NEW.schema_version) THEN
  RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='STATEMENT_MATCH_DRAFT_VERSION_REQUIRED';
 END IF;
 RETURN NULL;
END $check$;
REVOKE ALL ON FUNCTION crest_private.check_statement_match_draft_version() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.check_statement_match_draft_version() TO crest_schema_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
SET LOCAL ROLE crest_schema_owner;
CREATE CONSTRAINT TRIGGER statement_match_draft_version_proof AFTER INSERT ON crest.statement_match_draft_revisions
 DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION crest_private.check_statement_match_draft_version();
RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.save_fictional_statement_match_draft_v2(
 credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,
 business uuid,epoch uuid,operation uuid,statement uuid,expected_revision bigint,proposed jsonb,review_reason text,movement_from date
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $save$
DECLARE saved crest.statement_match_draft_revisions; previous crest.statement_match_draft_revisions;
 existing crest_private.operations; claimed uuid; digest text; receipt jsonb;
BEGIN
 PERFORM set_config('crest.business_id','',true),set_config('crest.actor_id','',true),set_config('crest.operation_id','',true);
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 IF jsonb_typeof(proposed) IS DISTINCT FROM 'array'
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='STATEMENT_MATCH_DRAFT_INPUT_REQUIRED'; END IF;
 IF operation IS NULL OR statement IS NULL OR movement_from IS NULL OR movement_from NOT BETWEEN DATE '0001-01-01' AND DATE '9999-12-31'
  OR expected_revision IS NULL OR expected_revision NOT BETWEEN 0 AND 9223372036854775806
  OR octet_length(proposed::text)>30000
  OR jsonb_array_length(proposed)>200
  OR review_reason IS NULL OR char_length(review_reason) NOT BETWEEN 1 AND 1000 OR review_reason<>btrim(review_reason)
  OR review_reason~'[[:cntrl:]]'
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='STATEMENT_MATCH_DRAFT_INPUT_REQUIRED'; END IF;
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),
  set_config('crest.operation_id',operation::text,true);
 digest:=encode(sha256(convert_to(jsonb_build_array('finance.statement_match_draft.save',2,business,actor,epoch,
  statement,expected_revision::text,proposed,review_reason,to_char(movement_from,'YYYY-MM-DD'))::text,'UTF8')),'hex');
 INSERT INTO crest_private.operations(business_id,operation_id,actor_id,command_type,schema_version,recovery_epoch,payload_hash,created_by,origin)
 VALUES(business,operation,actor,'finance.statement_match_draft.save',1,epoch,digest,actor,'manual')
 ON CONFLICT(business_id,operation_id) DO NOTHING RETURNING id INTO claimed;
 IF claimed IS NULL THEN
  SELECT * INTO existing FROM crest_private.operations o WHERE (o.business_id,o.operation_id,o.actor_id)=(business,operation,actor)
   AND o.command_type='finance.statement_match_draft.save' AND o.state='committed';
  IF NOT FOUND OR (existing.recovery_epoch,existing.payload_hash) IS DISTINCT FROM (epoch,digest)
  THEN RETURN jsonb_build_object('state','conflict','reason','operation'); END IF;
  PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
  RETURN jsonb_build_object('state','committed','receipt',existing.result);
 END IF;
 PERFORM FROM crest_private.finance_controls f WHERE f.business_id=business FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='P0001',MESSAGE='FINANCE_ACCOUNT_SETUP_REQUIRED'; END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 PERFORM FROM crest.statement_imports s WHERE (s.business_id,s.id)=(business,statement);
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='STATEMENT_MATCH_DRAFT_SOURCE_REQUIRED'; END IF;
 SELECT * INTO previous FROM crest.statement_match_draft_revisions d WHERE (d.business_id,d.statement_id)=(business,statement)
  ORDER BY d.revision DESC LIMIT 1;
 IF coalesce(previous.revision,0)<>expected_revision
 THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='STATEMENT_MATCH_DRAFT_REVISION_CONFLICT'; END IF;
 INSERT INTO crest.statement_match_draft_revisions(business_id,statement_id,revision,operation_id,audit_id,recorded_by,reason,allocations,movement_from_on,schema_version)
 VALUES(business,statement,expected_revision+1,operation,gen_random_uuid(),actor,review_reason,proposed,movement_from,2) RETURNING * INTO saved;
 receipt:=crest.statement_match_draft_receipt(saved);
 INSERT INTO crest_private.audit_events(id,business_id,operation_id,actor_id,created_by,entity_kind,entity_id,entity_version,action,reason,delta,origin)
 VALUES(saved.audit_id,business,operation,actor,actor,'statement_match_draft_revisions',statement,saved.revision,'review',review_reason,
  jsonb_build_object('schemaVersion',1,'before',CASE WHEN previous.revision IS NOT NULL
   THEN crest.statement_match_draft_receipt(previous) END,'after',receipt),'manual');
 UPDATE crest_private.operations o SET state='committed',result_schema_version=2,result=receipt
  WHERE (o.business_id,o.operation_id)=(business,operation);
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 RETURN jsonb_build_object('state','committed','receipt',receipt);
END $save$;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
REVOKE ALL ON FUNCTION crest_commands.save_fictional_statement_match_draft_v2(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,bigint,jsonb,text,date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.save_fictional_statement_match_draft_v2(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,bigint,jsonb,text,date) TO crest_finance_preview;
