-- HELD complete retained-source snapshot; not registered business export or backup.
SET LOCAL ROLE crest_schema_owner;
GRANT SELECT ON crest.opening_balance_details_origins TO crest_opening_worksheet_export_owner;
CREATE POLICY opening_details_origins_export ON crest.opening_balance_details_origins FOR SELECT TO crest_opening_worksheet_export_owner
 USING(business_id=nullif(current_setting('crest.opening_export_business_id',true),'')::uuid);
GRANT SELECT ON crest.opening_balance_details_items TO crest_opening_worksheet_export_owner;
CREATE POLICY opening_details_items_export ON crest.opening_balance_details_items FOR SELECT TO crest_opening_worksheet_export_owner
 USING(business_id=nullif(current_setting('crest.opening_export_business_id',true),'')::uuid);
GRANT SELECT ON crest.opening_balance_details_schedule_revisions TO crest_opening_worksheet_export_owner;
CREATE POLICY opening_details_revisions_export ON crest.opening_balance_details_schedule_revisions FOR SELECT TO crest_opening_worksheet_export_owner
 USING(business_id=nullif(current_setting('crest.opening_export_business_id',true),'')::uuid);
GRANT SELECT ON crest.opening_balance_details_item_revisions TO crest_opening_worksheet_export_owner;
CREATE POLICY opening_details_item_revisions_export ON crest.opening_balance_details_item_revisions FOR SELECT TO crest_opening_worksheet_export_owner
 USING(business_id=nullif(current_setting('crest.opening_export_business_id',true),'')::uuid);
CREATE POLICY opening_balance_details_export_operations ON crest_private.operations FOR SELECT TO crest_opening_worksheet_export_owner
 USING(business_id=nullif(current_setting('crest.opening_export_business_id',true),'')::uuid
  AND command_type IN ('finance.opening_balance_details.save','finance.opening_balance_details.retire'));
CREATE POLICY opening_balance_details_export_audits ON crest_private.audit_events FOR SELECT TO crest_opening_worksheet_export_owner
 USING(business_id=nullif(current_setting('crest.opening_export_business_id',true),'')::uuid
  AND EXISTS(SELECT FROM crest_private.operations o WHERE o.business_id=audit_events.business_id
   AND o.operation_id=audit_events.operation_id AND o.command_type IN('finance.opening_balance_details.save','finance.opening_balance_details.retire')));
GRANT EXECUTE ON FUNCTION crest_private.opening_balance_details_receipt(crest.opening_balance_details_schedule_revisions) TO crest_opening_worksheet_export_owner;
CREATE FUNCTION crest_commands.opening_balance_details_source_snapshot(requested_business uuid)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog,pg_temp
 SET row_security=on SET timezone='UTC' SET datestyle='ISO, YMD' AS $snapshot$
DECLARE origins jsonb; items jsonb; revisions jsonb; item_revisions jsonb; operations jsonb; audits jsonb; snapshot_result jsonb;
BEGIN
 IF current_setting('transaction_isolation')<>'repeatable read' OR current_setting('transaction_read_only')<>'on' THEN
  RAISE EXCEPTION USING ERRCODE='25001',MESSAGE='OPENING_BALANCE_DETAILS_SOURCE_SNAPSHOT_REQUIRED'; END IF;
 IF requested_business IS NULL THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OPENING_BALANCE_DETAILS_SOURCE_BUSINESS_REQUIRED'; END IF;
 PERFORM set_config('crest.opening_export_business_id',requested_business::text,true);
 SELECT coalesce(jsonb_agg(jsonb_build_object('id',r.id::text,'business_id',r.business_id::text,'source_namespace',r.source_namespace::text,'external_id',r.external_id::text,'operation_id',r.operation_id::text,'recorded_by',r.recorded_by::text,'recorded_at',to_char(r.recorded_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"')) ORDER BY r.id),'[]') INTO origins
 FROM(SELECT * FROM crest.opening_balance_details_origins a WHERE business_id=requested_business ORDER BY a.id LIMIT 20001) r;
 IF jsonb_array_length(origins)>20000 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='OPENING_BALANCE_DETAILS_SOURCE_LIMIT'; END IF;
 SELECT coalesce(jsonb_agg(jsonb_build_object('id',r.id::text,'business_id',r.business_id::text,'origin_id',r.origin_id::text,'source_kind',r.source_kind::text,'asset_id',r.asset_id::text,'owner_id',r.owner_id::text,'channel_id',r.channel_id::text,'cost_item_id',r.cost_item_id::text,'operation_id',r.operation_id::text,'recorded_by',r.recorded_by::text,'recorded_at',to_char(r.recorded_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"')) ORDER BY r.id),'[]') INTO items
 FROM(SELECT * FROM crest.opening_balance_details_items a WHERE business_id=requested_business ORDER BY a.id LIMIT 100001) r;
 IF jsonb_array_length(items)>100000 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='OPENING_BALANCE_DETAILS_SOURCE_LIMIT'; END IF;
 SELECT coalesce(jsonb_agg(jsonb_build_object('row',jsonb_build_object('id',r.id::text,'business_id',r.business_id::text,'worksheet_revision_id',r.worksheet_revision_id::text,'revision',r.revision::text,'prior_revision',r.prior_revision::text,'operation_id',r.operation_id::text,'audit_event_id',r.audit_event_id::text,'recorded_by',r.recorded_by::text,'recorded_at',to_char(r.recorded_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),'evidence',r.evidence::text,'evidence_sha256',r.evidence_sha256::text),'receipt',crest_private.opening_balance_details_receipt(r::crest.opening_balance_details_schedule_revisions)) ORDER BY r.worksheet_revision_id,r.revision),'[]') INTO revisions
 FROM(SELECT * FROM crest.opening_balance_details_schedule_revisions a WHERE business_id=requested_business ORDER BY a.worksheet_revision_id,a.revision LIMIT 101) r;
 IF jsonb_array_length(revisions)>100 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='OPENING_BALANCE_DETAILS_SOURCE_LIMIT'; END IF;
 SELECT coalesce(jsonb_agg(jsonb_build_object('id',r.id::text,'business_id',r.business_id::text,'schedule_revision_id',r.schedule_revision_id::text,'item_id',r.item_id::text,'origin_id',r.origin_id::text,'source_kind',r.source_kind::text,'sequence',r.sequence::text,'account_id',r.account_id::text,'account_version',r.account_version::text,'amount_cents',r.amount_cents::text,'evidence',r.evidence::text,'detail',r.detail::text,'operation_id',r.operation_id::text,'recorded_by',r.recorded_by::text,'recorded_at',to_char(r.recorded_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"')) ORDER BY r.id),'[]') INTO item_revisions
 FROM(SELECT * FROM crest.opening_balance_details_item_revisions a WHERE business_id=requested_business ORDER BY a.id LIMIT 100001) r;
 IF jsonb_array_length(item_revisions)>100000 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='OPENING_BALANCE_DETAILS_SOURCE_LIMIT'; END IF;
 SELECT coalesce(jsonb_agg(jsonb_build_object('id',r.id::text,'business_id',r.business_id::text,'operation_id',r.operation_id::text,'actor_id',r.actor_id::text,'command_type',r.command_type::text,'schema_version',r.schema_version::text,'recovery_epoch',r.recovery_epoch::text,'payload_hash',r.payload_hash::text,'state',r.state::text,'result_schema_version',r.result_schema_version::text,'result',r.result::text,'committed_at',to_char(r.committed_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),'created_at',to_char(r.created_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),'created_by',r.created_by::text,'origin',r.origin::text,'import_row_id',r.import_row_id::text) ORDER BY r.operation_id),'[]') INTO operations
 FROM(SELECT * FROM crest_private.operations a WHERE business_id=requested_business AND command_type IN('finance.opening_balance_details.save','finance.opening_balance_details.retire') ORDER BY a.operation_id LIMIT 1001) r;
 IF jsonb_array_length(operations)>1000 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='OPENING_BALANCE_DETAILS_SOURCE_LIMIT'; END IF;
 SELECT coalesce(jsonb_agg(jsonb_build_object('id',r.id::text,'business_id',r.business_id::text,'operation_id',r.operation_id::text,'actor_id',r.actor_id::text,'entity_kind',r.entity_kind::text,'entity_id',r.entity_id::text,'entity_version',r.entity_version::text,'action',r.action::text,'reason',r.reason::text,'effective_at',to_char(r.effective_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),'delta',r.delta::text,'created_at',to_char(r.created_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),'recorded_at',to_char(r.recorded_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),'created_by',r.created_by::text,'origin',r.origin::text,'import_row_id',r.import_row_id::text,'database_principal',r.database_principal::text,'payload',r.payload::text,'hash_input',r.hash_input::text,'event_hash',r.event_hash::text) ORDER BY r.operation_id),'[]') INTO audits
 FROM(SELECT * FROM crest_private.audit_events a WHERE business_id=requested_business AND EXISTS(SELECT FROM crest_private.operations o WHERE o.business_id=a.business_id AND o.operation_id=a.operation_id AND o.command_type IN('finance.opening_balance_details.save','finance.opening_balance_details.retire')) ORDER BY a.operation_id LIMIT 1001) r;
 IF jsonb_array_length(audits)>1000 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='OPENING_BALANCE_DETAILS_SOURCE_LIMIT'; END IF;
 snapshot_result:=jsonb_build_object('schemaVersion',1,'profile','crest.opening-balance-details-source-candidate.v1','catalogRegistered',false,
  'businessId',requested_business,'origins',origins,'items',items,'revisions',revisions,'itemRevisions',item_revisions,'operations',operations,'audits',audits,'completeBusinessExport',false);
 IF octet_length(snapshot_result::text)>33554432 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='OPENING_BALANCE_DETAILS_SOURCE_LIMIT'; END IF;
 RETURN snapshot_result;
END $snapshot$;
RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands TO crest_opening_worksheet_export_owner;
ALTER FUNCTION crest_commands.opening_balance_details_source_snapshot(uuid) OWNER TO crest_opening_worksheet_export_owner;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_opening_worksheet_export_owner;
REVOKE ALL ON FUNCTION crest_commands.opening_balance_details_source_snapshot(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.opening_balance_details_source_snapshot(uuid) TO crest_export;
