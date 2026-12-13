-- A saved original remains readable during a recovery pause. New writes retain
-- their mutation fence. Reuse the registered owner-return lookup authority.
RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
DO $original$
DECLARE signature text:='crest_commands.lookup_fictional_unclassified_outflow_original(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid)';definition text;
 before_text text:='PERFORM crest_commands.lock_mutation_authority($1,$2,$3,$4,$5,$6,$7,$8,$9,''finance.post'',true);';
 after_text text:='PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);';
BEGIN
 IF NOT EXISTS(SELECT FROM pg_proc WHERE oid=signature::regprocedure
  AND proowner='crest_finance_account_owner'::regrole AND prosecdef
  AND proconfig @> ARRAY['search_path=pg_catalog, pg_temp','row_security=on']
  AND encode(sha256(convert_to(prosrc,'UTF8')),'hex')='8491766a60212b7402c949e1520b68ee321066a670280294bfa30a2f84c24655')
 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='UNCLASSIFIED_ORIGINAL_LOOKUP_BASE_REQUIRED';END IF;
 definition:=pg_get_functiondef(signature::regprocedure);
 IF(length(definition)-length(replace(definition,before_text,'')))<>length(before_text)
 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='UNCLASSIFIED_ORIGINAL_LOOKUP_BASE_REQUIRED';END IF;
 EXECUTE replace(definition,before_text,after_text);
END $original$;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
