-- Held168 closing barrier: use the existing authorization lock order, with an
-- exclusive recovery-authority row lock before the common finance lock. Other
-- authenticated business mutations retain their existing shared row lock.
-- No new table mutation privilege or normal runtime command grant is added.
RESET ROLE;
DO $base$ BEGIN
 IF (SELECT count(*) FROM supabase_migrations.schema_migrations) NOT IN(167,168)
 OR to_regprocedure('crest_commands.lock_period_closing_mutation_authority_v168(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,text,boolean)') IS NOT NULL
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='PERIOD_CLOSING_BARRIER_BASE_REQUIRED';END IF;
END $base$;
GRANT CREATE ON SCHEMA crest_commands TO crest_session_owner;
SET LOCAL ROLE crest_session_owner;
DO $authority$
DECLARE definition text;before_text text:='PERFORM r.id FROM crest_private.business_recovery_authorities r WHERE r.business_id=requested_business FOR SHARE;';
BEGIN
 definition:=pg_get_functiondef('crest_commands.lock_mutation_authority(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,text,boolean)'::regprocedure);
 IF encode(sha256(convert_to(definition,'UTF8')),'hex')<>'65c9d9b3b95c652900bba8a812d32eb63c36b6b9484b95bfb512542729309916'
 OR (length(definition)-length(replace(definition,before_text,'')))<>length(before_text)
 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='PERIOD_CLOSING_BARRIER_AUTHORITY_REQUIRED';END IF;
 definition:=replace(definition,'CREATE OR REPLACE FUNCTION crest_commands.lock_mutation_authority(','CREATE OR REPLACE FUNCTION crest_commands.lock_period_closing_mutation_authority_v168(');
 definition:=replace(definition,before_text,'PERFORM r.id FROM crest_private.business_recovery_authorities r WHERE r.business_id=requested_business FOR UPDATE;');
 EXECUTE definition;
END $authority$;
REVOKE ALL ON FUNCTION crest_commands.lock_period_closing_mutation_authority_v168(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,text,boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.lock_period_closing_mutation_authority_v168(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,text,boolean) TO crest_finance_account_owner;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_session_owner;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
DO $commands$
DECLARE signature text;definition text;expected text;position integer;needle text:='crest_commands.lock_mutation_authority(';
BEGIN
 FOR signature,expected IN VALUES
 ('crest_commands.lock_fictional_period_closing_save_v168(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid)','adeaa1d7d61c9edc42dc644060fa001ff435f7695f2830ad51a7fdfc3775373d'),
 ('crest_commands.close_fictional_accounting_period_v168(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,jsonb,jsonb)','12472d92e35786b71ca89beff024b28966737564f088d890b8daa53306b3808f')
 LOOP
  definition:=pg_get_functiondef(signature::regprocedure);
  IF encode(sha256(convert_to(definition,'UTF8')),'hex')<>expected THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='PERIOD_CLOSING_BARRIER_COMMAND_REQUIRED';END IF;
  position:=strpos(definition,needle);IF position=0 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='PERIOD_CLOSING_BARRIER_COMMAND_REQUIRED';END IF;
  definition:=overlay(definition PLACING 'crest_commands.lock_period_closing_mutation_authority_v168(' FROM position FOR length(needle));
  EXECUTE definition;
 END LOOP;
END $commands$;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
