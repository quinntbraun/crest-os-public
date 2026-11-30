-- Held167 statement checks admit current validated accounting templates.
-- No report protocols, statement equations, grants or accepted migration bytes change.
RESET ROLE;
DO $upgrade$
DECLARE item record;routine regprocedure;definition text;source text;
BEGIN
 IF (SELECT count(*) FROM supabase_migrations.schema_migrations)<>166 OR NOT EXISTS(SELECT FROM supabase_migrations.schema_migrations WHERE version='20270526185000' AND name='owner_custody_interval_history') THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='STATEMENT_CURRENT_CONTEXT_BASE_REQUIRED';END IF;
 FOR item IN SELECT * FROM(VALUES
 ('crest_commands.read_fictional_statement_match_review_v2(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,date)','82a73d05244b19a46027d54546b221b700803c0641359814289c36237135792f'),
 ('crest_commands.review_fictional_opening_statement_reconciliation(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint,jsonb,jsonb)','c649046f1a33e0cc82e1e42bf3b099f2fbd332f1fd219d859e368fdfe6a73c53'),
 ('crest_private.initial_statement_plan_v2(uuid,uuid,bigint,jsonb,jsonb,text)','a2662d3d03476033dd0b5d62b1686215e1a48b7902d1f4ebd18ccc9f1919e00f'),
 ('crest_private.statement_plan_v3(uuid,uuid,bigint,uuid,jsonb,jsonb,text)','c09bc622b7666fdc9e6c5f0362ae0525f44badc1a5170bda382eeca7aac42a72'),
 ('crest_commands.read_fictional_reconciliation_workspace(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid)','9983dde41b14279cb706e20146f18647c29de5c36e21281a3082d0ba5cc63fdc')
 ) expected(signature,digest) LOOP
  routine:=item.signature::regprocedure;
  SELECT replace(prosrc,E'\r\n',E'\n'),pg_get_functiondef(oid) INTO STRICT source,definition FROM pg_proc WHERE oid=routine;
  IF encode(sha256(convert_to(source,'UTF8')),'hex')<>item.digest OR source NOT LIKE '%crest_private.fictional_opening_report_context(%' THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='STATEMENT_CURRENT_CONTEXT_SOURCE_REQUIRED';END IF;
  EXECUTE replace(definition,'crest_private.fictional_opening_report_context(','crest_private.owner_actual_return_report_context(');
 END LOOP;
END $upgrade$;
