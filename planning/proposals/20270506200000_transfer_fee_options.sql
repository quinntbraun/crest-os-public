-- HELD150: dated provider identities include inactive channels for retained transfer provenance.
RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.read_fictional_transfer_fee_options(
 credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,actual_date date
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $options$
DECLARE base jsonb;accounts jsonb;total bigint;
BEGIN
 base:=crest_commands.read_fictional_business_transfer_options($1,$2,$3,$4,$5,$6,$7,$8,$9);
 WITH candidates AS MATERIALIZED(
 SELECT DISTINCT ON(v.account_id,v.provider_namespace)v.account_id,v.provider_namespace,a.code,v.label
 FROM crest.money_channel_versions v JOIN crest.accounts a ON a.business_id=v.business_id AND a.id=v.account_id
 WHERE v.business_id=business AND v.effective_from<=actual_date AND v.kind IN('bank','wallet') AND v.ownership_scope='dedicated_business'
 ORDER BY v.account_id,v.provider_namespace,v.effective_from DESC,v.version DESC,v.id
 LIMIT 201
 ) SELECT count(*),coalesce(jsonb_agg(jsonb_build_object('accountId',account_id,'providerNamespace',provider_namespace,'accountCode',code,'label',label) ORDER BY account_id,provider_namespace COLLATE "C"),'[]'::jsonb) INTO total,accounts FROM candidates;
 IF total>200 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='TRANSFER_FEE_OPTIONS_CAPACITY_REQUIRED';END IF;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 RETURN base||jsonb_build_object('schemaVersion',2,'feeAccounts',accounts);
END $options$;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_transfer_fee_options(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,date) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
