-- Held authenticated original-outcome lookup and immutable transfer history.
-- An absent original is not authorization to retry under another operation.
RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.lookup_fictional_business_transfer_original(
 credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,
 business uuid,review_epoch uuid,operation uuid,original_epoch uuid,transfer uuid,leg uuid
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $lookup$
DECLARE saved crest_private.operations;l crest.business_transfer_legs;result jsonb;
BEGIN
 IF operation IS NULL OR original_epoch IS NULL OR transfer IS NULL OR leg IS NULL THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='BUSINESS_TRANSFER_ORIGINAL_REQUIRED';END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id',operation::text,true);
 SELECT * INTO saved FROM crest_private.operations o WHERE(o.business_id,o.operation_id,o.actor_id)=(business,operation,actor) AND o.state='committed';
 IF NOT FOUND THEN result:=jsonb_build_object('state',CASE WHEN original_epoch=review_epoch THEN 'absent' ELSE 'review_required' END);
 ELSIF saved.command_type<>'finance.business_transfer.record' OR saved.recovery_epoch<>original_epoch THEN result:=jsonb_build_object('state','conflict','reason','operation');
 ELSE
  SELECT * INTO l FROM crest.business_transfer_legs WHERE(business_id,id,transfer_id,operation_id,created_by)=(business,leg,transfer,operation,actor);
  IF l.id IS NULL OR saved.result IS DISTINCT FROM crest_private.business_transfer_receipt(l) THEN result:=jsonb_build_object('state','conflict','reason','operation');
  ELSE result:=jsonb_build_object('state','committed','receipt',saved.result);END IF;
 END IF;
 PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,'finance.post',true);
 RETURN result;
END $lookup$;
CREATE FUNCTION crest_commands.read_fictional_business_transfer_history(
 credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,transfer uuid
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $history$
DECLARE t crest.business_money_transfers;result jsonb;legs jsonb;total bigint;remaining numeric;initial_kind text;
BEGIN
 IF transfer IS NULL THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='BUSINESS_TRANSFER_HISTORY_REQUIRED';END IF;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 PERFORM set_config('crest.business_id',business::text,true),set_config('crest.actor_id',actor::text,true),set_config('crest.operation_id','',true);
 PERFORM f.id FROM crest_private.finance_controls f WHERE f.business_id=business FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_NOT_READY';END IF;
 SELECT * INTO t FROM crest.business_money_transfers WHERE(business_id,id)=(business,transfer);
 IF t.id IS NULL THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='BUSINESS_TRANSFER_SCOPE_REQUIRED';END IF;
 SELECT count(*) INTO total FROM crest.business_transfer_legs WHERE(business_id,transfer_id)=(business,transfer);
 IF total>10000 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='BUSINESS_TRANSFER_HISTORY_CAPACITY_REQUIRED';END IF;
 SELECT kind INTO initial_kind FROM crest.business_transfer_legs WHERE(business_id,transfer_id)=(business,transfer) AND kind IN('dispatch','same_day');
 SELECT CASE WHEN initial_kind='same_day' THEN 0 ELSE t.gross_cents::numeric-coalesce(sum(l.gross_cents::numeric) FILTER(WHERE l.kind IN('arrival','return')),0) END INTO remaining
 FROM crest.business_transfer_legs l WHERE(l.business_id,l.transfer_id)=(business,transfer);
 SELECT coalesce(jsonb_agg(jsonb_build_object('legId',l.id,'operationId',l.operation_id,'eventId',e.id,'commitSequence',g.commit_sequence::text,
  'kind',l.kind,'actualOn',l.actual_on,'grossCents',l.gross_cents::text,'netCents',l.net_cents::text,'feeState',l.fee_state,'feeCents',l.fee_cents::text,
  'feeConfirmation',l.fee_confirmation,'originVersionId',l.origin_version_id,'destinationVersionId',l.destination_version_id,
  'transitMappingId',l.transit_mapping_id,'feeMappingId',l.fee_mapping_id,'outflowEvidenceId',l.outflow_evidence_id,'inflowEvidenceId',l.inflow_evidence_id,
  'outflowConfirmation',l.outflow_confirmation,'inflowConfirmation',l.inflow_confirmation,
  'settlementEvidence',jsonb_build_object('reference',l.settlement_reference,'sha256',l.settlement_sha256),'reason',l.reason,
  'createdBy',l.created_by,'createdAt',to_char(l.created_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"')) ORDER BY g.commit_sequence),'[]'::jsonb) INTO legs
 FROM crest.business_transfer_legs l JOIN crest.financial_events e ON(e.business_id,e.business_transfer_leg_id)=(l.business_id,l.id)
 JOIN crest.atomic_finance_groups g ON(g.business_id,g.id)=(e.business_id,e.group_id) WHERE(l.business_id,l.transfer_id)=(business,transfer);
 IF jsonb_array_length(legs)<>total OR remaining<0 OR initial_kind IS NULL THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='BUSINESS_TRANSFER_HISTORY_SOURCE_REQUIRED';END IF;
 result:=jsonb_build_object('schemaVersion',1,'businessId',business,'transferId',t.id,'originChannelId',t.origin_channel_id,'destinationChannelId',t.destination_channel_id,
  'originAccountId',t.origin_account_id,'destinationAccountId',t.destination_account_id,'grossCents',t.gross_cents::text,'feeExpectationCents',t.fee_expectation_cents::text,
  'remainingTransitCents',remaining::text,'state',CASE WHEN remaining=0 THEN 'settled' ELSE 'in_transit' END,'legs',legs,'completeBooks',false);
 IF octet_length(result::text)>16777216 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='BUSINESS_TRANSFER_HISTORY_CAPACITY_REQUIRED';END IF;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 RETURN result||jsonb_build_object('sourceSha256',encode(sha256(convert_to(result::text,'UTF8')),'hex'));
END $history$;
REVOKE ALL ON FUNCTION crest_commands.lookup_fictional_business_transfer_original(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,uuid),crest_commands.read_fictional_business_transfer_history(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
