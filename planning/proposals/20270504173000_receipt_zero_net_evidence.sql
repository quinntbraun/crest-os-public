-- HELD150. A zero-net provider envelope is typed evidence, never a money movement.
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
DO $baseline$ BEGIN IF(SELECT pg_get_expr(conbin,conrelid) FROM pg_constraint WHERE conrelid='crest.external_money_evidence'::regclass AND conname='external_money_evidence_signed_cents_check') IS DISTINCT FROM '(signed_cents <> 0)' THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='RECEIPT_ZERO_EVIDENCE_BASELINE_REQUIRED';END IF;END $baseline$;
ALTER TABLE crest.external_money_evidence DROP CONSTRAINT external_money_evidence_signed_cents_check;
ALTER TABLE crest.external_money_evidence ADD CONSTRAINT external_money_evidence_signed_cents_check CHECK((signed_cents<>0 AND zero_net_receipt_payment_id IS NULL) OR(signed_cents=0 AND zero_net_receipt_payment_id IS NOT NULL));
RESET ROLE;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.verify_zero_net_receipt_evidence() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $zero$
DECLARE event uuid;
BEGIN
 IF NEW.signed_cents<>0 THEN RETURN NULL;END IF;
 SELECT e.id INTO event FROM crest.receipt_embedded_fees f JOIN crest.payments p ON(p.business_id,p.id)=(f.business_id,f.payment_id) JOIN crest.financial_events e ON(e.business_id,e.payment_id)=(p.business_id,p.id) JOIN crest.money_channel_versions v ON(v.business_id,v.id)=(p.business_id,p.channel_version_id)
 WHERE(f.business_id,f.zero_net_evidence_id,f.net_cents)=(NEW.business_id,NEW.id,0) AND p.gross_cents=f.cents AND e.template='P03'
 AND(p.id,v.provider_namespace,v.account_id,p.actual_on)=(NEW.zero_net_receipt_payment_id,NEW.provider_namespace,NEW.external_account_id,NEW.confirmed_on)
 AND NOT EXISTS(SELECT FROM crest.money_movements m WHERE(m.business_id,m.event_id)=(p.business_id,e.id));
 IF event IS NULL THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='RECEIPT_ZERO_EVIDENCE_SOURCE_REQUIRED';END IF;
 PERFORM crest_private.verify_direct_receipt_with_fee(NEW.business_id,event);RETURN NULL;
END $zero$;
REVOKE ALL ON FUNCTION crest_private.verify_zero_net_receipt_evidence() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.verify_zero_net_receipt_evidence() TO crest_schema_owner;
DO $dispatch$ DECLARE definition text;body text;BEGIN
 SELECT pg_get_functiondef(p.oid),p.prosrc INTO definition,body FROM pg_proc p WHERE p.oid='crest_private.verify_direct_receipt_rows()'::regprocedure;
 IF encode(sha256(convert_to(body,'UTF8')),'hex')<>'84c15a3f091afbd74d4bfa052dbed79129ea58d1f4deb499a0d2fe0db5056b88' THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='RECEIPT_ZERO_ROW_DISPATCH_BASELINE_REQUIRED';END IF;
 EXECUTE replace(definition,' -- BEGIN OPENING DISPATCH',E' IF TG_TABLE_NAME=''external_money_evidence'' THEN\n  IF NEW.zero_net_receipt_payment_id IS NOT NULL THEN\n   SELECT e.id INTO source_event FROM crest.receipt_embedded_fees f JOIN crest.financial_events e ON(e.business_id,e.payment_id)=(f.business_id,f.payment_id) WHERE(f.business_id,f.payment_id,f.zero_net_evidence_id,f.net_cents)=(NEW.business_id,NEW.zero_net_receipt_payment_id,NEW.id,0);\n   IF source_event IS NULL THEN RAISE EXCEPTION USING ERRCODE=''23514'',MESSAGE=''RECEIPT_ZERO_EVIDENCE_SOURCE_REQUIRED'';END IF;\n   PERFORM crest_private.verify_finance_event_posting(NEW.business_id,source_event);RETURN NULL;\n  END IF;\n END IF;\n -- BEGIN OPENING DISPATCH');
END $dispatch$;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner;
SET LOCAL ROLE crest_schema_owner;
CREATE CONSTRAINT TRIGGER zero_net_receipt_evidence_source AFTER INSERT ON crest.external_money_evidence DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION crest_private.verify_zero_net_receipt_evidence();
RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
DO $normal$ DECLARE definition text;BEGIN
 SELECT pg_get_functiondef('crest_commands.record_direct_fictional_receipt_with_tip(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,uuid,bigint,date,bigint,text,text,jsonb,jsonb,uuid,jsonb)'::regprocedure) INTO definition;
 IF encode(sha256(convert_to(definition,'UTF8')),'hex')<>'d375889d0cf073645c5dc0f1891744ceca40a28f43fd77da603d859a5aa4912b' THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='RECEIPT_ZERO_DUPLICATE_BASELINE_REQUIRED';END IF;
 definition:=replace(definition,'JOIN crest.money_movements m ON m.business_id=e.business_id AND m.event_id=e.id',E'LEFT JOIN crest.money_movements m ON m.business_id=e.business_id AND m.event_id=e.id\n   LEFT JOIN crest.receipt_embedded_fees fee_before ON(fee_before.business_id,fee_before.payment_id)=(p.business_id,p.id)');
 definition:=replace(definition,'(external_identity IS NULL OR m.evidence_id IS NULL)','(external_identity IS NULL OR coalesce(m.evidence_id,fee_before.zero_net_evidence_id) IS NULL)');
 EXECUTE definition;
END $normal$;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
