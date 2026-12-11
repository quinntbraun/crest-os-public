-- Held163 explicit refusal for provider identities on physical cash.
-- Cash channel identity has no provider; never manufacture one or acknowledge a write.
RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
DO $guard$
DECLARE routine oid:=to_regprocedure('crest_commands.record_direct_fictional_custody_receipt(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,uuid,bigint,date,bigint,text,text,jsonb,jsonb,uuid,jsonb)');definition text;needle text:=' IF external_identity IS NOT NULL AND EXISTS(SELECT FROM crest.external_money_evidence ev';
BEGIN
 IF routine IS NULL OR NOT EXISTS(SELECT FROM pg_proc p WHERE p.oid=routine AND p.proowner='crest_finance_account_owner'::regrole AND p.prosecdef
  AND encode(sha256(convert_to(replace(p.prosrc,E'\r\n',E'\n'),'UTF8')),'hex')='d4103ee4d7933a31ca93a598d214f47edfd3e01c08f98683c3f5bdb9b7e61d9d')
 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='CUSTODY_RECEIPT_RUNTIME_BASELINE_REQUIRED';END IF;
 definition:=replace(pg_get_functiondef(routine),E'\r\n',E'\n');
 IF strpos(definition,needle)=0 OR strpos(substr(definition,strpos(definition,needle)+length(needle)),needle)>0
 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='CUSTODY_RECEIPT_RUNTIME_BASELINE_REQUIRED';END IF;
 EXECUTE replace(definition,needle,E' IF channel.kind=\'cash\' AND external_identity IS NOT NULL THEN\n  RAISE EXCEPTION USING ERRCODE=\'22023\',MESSAGE=\'DIRECT_RECEIPT_INPUT_REQUIRED\';\n END IF;\n'||needle);
END $guard$;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
