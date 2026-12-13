-- HELD authoritative account/date review for an opening supplier payment.
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.read_fictional_supplier_settlement_options(
 credential_hash bytea,expected_session uuid,expected_actor uuid,expected_issuer text,expected_subject uuid,
 expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,
 requested_payable uuid,actual_on date
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER
SET search_path=pg_catalog,pg_temp SET row_security=on AS $options$
DECLARE authority jsonb; p crest.supplier_payables; source record; channels jsonb; remaining numeric; open_period boolean;
BEGIN
 IF requested_payable IS NULL OR actual_on IS NULL OR actual_on NOT BETWEEN DATE '1900-01-01' AND DATE '9999-12-31'
 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='SUPPLIER_SETTLEMENT_INPUT_REQUIRED'; END IF;
 authority:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 PERFORM set_config('crest.business_id',requested_business::text,true);
 SELECT * INTO p FROM crest.supplier_payables WHERE business_id=requested_business AND id=requested_payable;
 IF NOT FOUND THEN RETURN jsonb_build_object('state','absent'); END IF;
 SELECT * INTO source FROM crest_private.supplier_payable_origin(p);
 IF NOT FOUND THEN RETURN jsonb_build_object('state','absent'); END IF;
 IF actual_on<source.effective_on OR actual_on>(statement_timestamp() AT TIME ZONE (authority->>'timezone'))::date
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='SUPPLIER_SETTLEMENT_ACTUAL_DATE_REQUIRED'; END IF;
 SELECT p.gross_cents::numeric-coalesce(sum(s.paid_cents::numeric),0) INTO remaining
 FROM crest.supplier_payable_settlements s WHERE s.business_id=requested_business AND s.payable_id=p.id;
 SELECT coalesce(jsonb_agg(jsonb_build_object('channelId',v.channel_id,'version',v.version::text,'label',v.label,'kind',v.kind)
  ORDER BY v.label,v.id),'[]'::jsonb) INTO channels FROM (
  SELECT candidate.* FROM crest.money_channel_versions candidate WHERE candidate.business_id=requested_business
   AND candidate.id=crest_private.direct_receipt_channel(requested_business,candidate.channel_id,actual_on,authority->>'timezone')
  ORDER BY candidate.label,candidate.id LIMIT 181
 ) v;
 IF jsonb_array_length(channels)>180 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='SUPPLIER_SETTLEMENT_OPTIONS_LIMIT'; END IF;
 SELECT EXISTS(SELECT FROM crest.accounting_periods period
  LEFT JOIN LATERAL(SELECT h.state FROM crest.accounting_period_locks h WHERE h.business_id=period.business_id AND h.period_id=period.id
   ORDER BY h.generation DESC LIMIT 1) last_lock ON true
  WHERE period.business_id=requested_business AND period.time_zone=authority->>'timezone'
   AND actual_on BETWEEN period.starts_on AND period.through_on AND last_lock.state IS DISTINCT FROM 'locked') INTO open_period;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 RETURN jsonb_build_object('state','review','schemaVersion',1,'businessId',requested_business,'payableId',p.id,
  'actualOn',to_char(actual_on,'YYYY-MM-DD'),'remainingCents',remaining::text,'openPeriod',open_period,'channels',channels);
END $options$;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_supplier_settlement_options(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.read_fictional_supplier_settlement_options(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,date) TO crest_finance_preview;
