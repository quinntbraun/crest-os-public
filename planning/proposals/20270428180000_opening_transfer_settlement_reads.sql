-- Held authenticated opening-lot and paginated immutable history readers.
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
CREATE FUNCTION crest_private.opening_transfer_lot(business uuid,component uuid)
RETURNS jsonb LANGUAGE sql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on AS $lot$
 SELECT jsonb_build_object('componentId',c.id,'cutoverId',c.cutover_id,'openingOn',o.cutover_on,
 'departedAt',c.basis->'source'->'detail'->>'departedAt','transferReference',c.basis->'source'->'detail'->>'transferReference',
 'originAccountId',origin.id,'destinationAccountId',destination.id,'transitAccountId',c.account_id,
 'originLabel',coalesce(ov.name,origin.code),'destinationLabel',coalesce(dv.name,destination.code),
 'openingCents',c.debit_cents::text,'remainingTransitCents',(c.debit_cents::numeric-coalesce(t.consumed,0))::text,
 'settlementCount',coalesce(t.count,0)::text,'sequence',(c.plan_sequence*10001+c.component_sequence)::text,
 'state',CASE WHEN c.debit_cents::numeric=coalesce(t.consumed,0) THEN 'settled' ELSE 'in_transit' END)
 FROM crest.opening_posted_components c JOIN crest.opening_cutovers o ON(o.business_id,o.id)=(c.business_id,c.cutover_id)
 JOIN crest.accounts origin ON(origin.business_id,origin.id)=(c.business_id,(c.basis->'source'->'detail'->>'originAccountId')::uuid)
 JOIN crest.accounts destination ON(destination.business_id,destination.id)=(c.business_id,(c.basis->'source'->'detail'->>'destinationAccountId')::uuid)
 LEFT JOIN LATERAL(SELECT name FROM crest.account_versions v WHERE(v.business_id,v.account_id)=(origin.business_id,origin.id) ORDER BY version DESC LIMIT 1)ov ON true
 LEFT JOIN LATERAL(SELECT name FROM crest.account_versions v WHERE(v.business_id,v.account_id)=(destination.business_id,destination.id) ORDER BY version DESC LIMIT 1)dv ON true
 LEFT JOIN LATERAL(SELECT sum(s.gross_cents::numeric) AS consumed,count(*) AS count FROM crest.opening_transfer_settlements s WHERE(s.business_id,s.component_id)=(c.business_id,c.id))t ON true
 WHERE(c.business_id,c.id)=(business,component) AND c.source_kind='transfer_transit' AND c.debit_cents>0 AND c.credit_cents=0;
$lot$;
REVOKE ALL ON FUNCTION crest_private.opening_transfer_lot(uuid,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.opening_transfer_lot(uuid,uuid) TO crest_finance_account_owner;
RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.read_fictional_opening_transfer_lots(
 credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,status text,after_sequence bigint
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $lots$
DECLARE data jsonb;result jsonb;next_cursor text;
BEGIN
 IF status IS NULL OR status NOT IN('all','in_transit','settled') OR(after_sequence IS NOT NULL AND after_sequence<1) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OPENING_TRANSFER_DIRECTORY_REQUIRED';END IF;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id','',true);
 PERFORM f.id FROM crest_private.finance_controls f WHERE f.business_id=business FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_NOT_READY';END IF;
 WITH lots AS MATERIALIZED(SELECT crest_private.opening_transfer_lot(business,c.id) AS item,c.plan_sequence*10001+c.component_sequence AS sequence
 FROM crest.opening_posted_components c WHERE c.business_id=business AND c.source_kind='transfer_transit' AND c.debit_cents>0 AND c.credit_cents=0
 AND(after_sequence IS NULL OR c.plan_sequence*10001+c.component_sequence<after_sequence)),bounded AS(
 SELECT * FROM lots WHERE item IS NOT NULL AND(status='all' OR item->>'state'=status) ORDER BY sequence DESC LIMIT 51)
 SELECT coalesce(jsonb_agg(item ORDER BY sequence DESC),'[]'::jsonb) INTO data FROM bounded;
 IF jsonb_array_length(data)>50 THEN next_cursor:=data->49->>'sequence';data:=data-50;END IF;
 result:=jsonb_build_object('schemaVersion',1,'businessId',business,'status',status,'afterSequence',after_sequence::text,'rows',data,'nextCursor',next_cursor,'completeBooks',false);
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);RETURN result;
END $lots$;
CREATE FUNCTION crest_commands.read_fictional_opening_transfer_history(
 credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,component uuid,after_sequence bigint
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $history$
DECLARE lot jsonb;data jsonb;result jsonb;next_cursor text;
BEGIN
 IF component IS NULL OR(after_sequence IS NOT NULL AND after_sequence<1) THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='OPENING_TRANSFER_HISTORY_REQUIRED';END IF;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id','',true);
 PERFORM f.id FROM crest_private.finance_controls f WHERE f.business_id=business FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_NOT_READY';END IF;
 lot:=crest_private.opening_transfer_lot(business,component);
 IF lot IS NULL THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OPENING_TRANSFER_SCOPE_REQUIRED';END IF;
 WITH bounded AS(SELECT s,g.commit_sequence,g.recovery_epoch FROM crest.opening_transfer_settlements s
 JOIN crest.financial_events e ON(e.business_id,e.opening_transfer_settlement_id)=(s.business_id,s.id)
 JOIN crest.atomic_finance_groups g ON(g.business_id,g.id)=(e.business_id,e.group_id)
 WHERE(s.business_id,s.component_id)=(business,component) AND(after_sequence IS NULL OR g.commit_sequence<after_sequence)
 ORDER BY g.commit_sequence DESC LIMIT 51)
 SELECT coalesce(jsonb_agg(jsonb_build_object('operation',jsonb_build_object('operationId',(s).operation_id,'recoveryEpoch',recovery_epoch,'componentId',component,'settlementId',(s).id),
 'body',crest_private.opening_transfer_body(s),'receipt',crest_private.opening_transfer_receipt(s),'commitSequence',commit_sequence::text,
 'createdBy',(s).created_by,'createdAt',to_char((s).created_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"')) ORDER BY commit_sequence DESC),'[]'::jsonb) INTO data FROM bounded;
 IF jsonb_array_length(data)>50 THEN next_cursor:=data->49->>'commitSequence';data:=data-50;END IF;
 result:=jsonb_build_object('schemaVersion',1,'businessId',business,'componentId',component,'afterSequence',after_sequence::text,'lot',lot,'rows',data,'nextCursor',next_cursor,'completeBooks',false);
 IF octet_length(result::text)>1048576 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='OPENING_TRANSFER_HISTORY_CAPACITY_REQUIRED';END IF;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);RETURN result;
END $history$;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_opening_transfer_lots(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,text,bigint),crest_commands.read_fictional_opening_transfer_history(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
