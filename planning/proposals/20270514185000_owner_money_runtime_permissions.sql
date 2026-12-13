-- PROPOSED154: adopt the exact tested private owner-money runtime surface.
-- Source registration, installation and financial activation remain separate.
-- No new login, public/export financial execution, business record or journal.
RESET ROLE;
DO $permissions$ DECLARE signature text;routine oid;body_pins constant jsonb:='{"crest_commands.read_fictional_owner_money_directory(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,date,text,uuid)":"db12319311f2abdb3af564c922b34c1173dfb41147f759bedf801c8256be3a4c","crest_commands.read_fictional_owner_money_history(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,date,text,uuid,bigint,bigint)":"46bbdf64995dfc04877a793bd3bba352d9618b7435932d56a7f8415ea878c1f8","crest_commands.read_fictional_owner_money_action_options(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,date)":"739e35c3d9e1a232921aef6220ebe147343578c8fb45ace86808bcba55c7c191","crest_commands.reimburse_fictional_owner(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,bigint,date,text,jsonb,jsonb,jsonb,text,jsonb)":"d7d942fdd2417a15a0beb2d2c4f04b18750a76a086d17b210afd139495700b29","crest_commands.lookup_fictional_owner_repayment(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid)":"99b5d6330d1cb1aefced9bc7c705dd33fbb8f39b0c19054bc2a663fcd73ba37e","crest_commands.retire_fictional_owner_repayment(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,text)":"7f9852eca071286bee4521662dc88b8363f8997c2e801db690138b8d708a49a8","crest_commands.return_fictional_owner_capital(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,bigint,date,text,jsonb,jsonb,jsonb,text,jsonb)":"5639348ad2bac53b6805d70d13b2b3195aa183c9c65c33df444d1609241a843a","crest_commands.lookup_fictional_owner_capital_return(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid)":"a33d02db4c310fc755f71fc2655683c48fe6e49bca2d45d45520424e17b26917","crest_commands.retire_fictional_owner_capital_return(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,text)":"0b5530e2de2ee62ab7431bfe77647077972272f97ebc2dfc1e901b366cf6d393","crest_commands.correct_fictional_contribution_to_owner_payable(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,uuid,date,jsonb,jsonb,text,boolean)":"eba759a3a0047f3133aa41934cdd2b4083fa76bdb4be4083ce6651bd0abf4169","crest_commands.correct_fictional_owner_payable_to_contribution(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,uuid,date,jsonb,jsonb,text,boolean)":"9fdce8821c6fbc26f4652aaf5b092ce90d9e9e6d5981326ab5dbda35a81ab26b","crest_commands.lookup_fictional_owner_funding_correction(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid)":"7f76e6614691d28fc08aa1eb4954bd17ddfa8bcb5622be6797df1a41bd1eb47e","crest_commands.lookup_fictional_owner_funding_restoration(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid)":"764f3efa11fb18ead1dc8c2a974759c1482bfc2f2c61d96cbaea774f1918a34d","crest_commands.retire_fictional_owner_funding_correction(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,uuid,text)":"c0d4f1b7b719cebfaead5a8f37b34d932181b992493c882ea608fcfe088d58d7","crest_commands.retire_fictional_owner_funding_restoration(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,uuid,text)":"476707c37628ba4491f39875ac84d7583c75a295e5d08e019bb3ddea25b10959","crest_commands.read_fictional_owner_return_review(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,date,uuid)":"9e7579e3ef80577b532575982faa770553357b83e31eedc403bd002e306a4db6","crest_commands.reverse_fictional_owner_capital_return(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,date,text,jsonb,jsonb,jsonb,text,boolean)":"d3c56b44ae1548155c0c0ce8b87d790ea7a39d0b08b6b6bba5bbc2a17b02449e","crest_commands.lookup_fictional_owner_capital_return_reversal(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid)":"7979b66859e0d1d43de2ae95d02d3474b0d1d5ae61a3c7a1b1dc083402b9947e","crest_commands.retire_fictional_owner_capital_return_reversal(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,text)":"fcde1e6c20ffb773e35615b81ed254e0535647189cd1738cd20674f8f6958a2e"}'::jsonb;BEGIN
 IF NOT EXISTS(SELECT FROM pg_roles WHERE rolname='crest_finance_preview' AND NOT(rolcanlogin OR rolsuper OR rolbypassrls OR rolcreatedb OR rolcreaterole OR rolreplication OR rolinherit))
 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_RUNTIME_ROLE_BASELINE_REQUIRED';END IF;
 FOREACH signature IN ARRAY ARRAY['crest_commands.read_fictional_owner_money_directory(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,date,text,uuid)',
 'crest_commands.read_fictional_owner_money_history(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,date,text,uuid,bigint,bigint)',
 'crest_commands.read_fictional_owner_money_action_options(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,date)',
 'crest_commands.reimburse_fictional_owner(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,bigint,date,text,jsonb,jsonb,jsonb,text,jsonb)',
 'crest_commands.lookup_fictional_owner_repayment(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid)',
 'crest_commands.retire_fictional_owner_repayment(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,text)',
 'crest_commands.return_fictional_owner_capital(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,bigint,date,text,jsonb,jsonb,jsonb,text,jsonb)',
 'crest_commands.lookup_fictional_owner_capital_return(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid)',
 'crest_commands.retire_fictional_owner_capital_return(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,text)',
 'crest_commands.correct_fictional_contribution_to_owner_payable(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,uuid,date,jsonb,jsonb,text,boolean)',
 'crest_commands.correct_fictional_owner_payable_to_contribution(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,uuid,date,jsonb,jsonb,text,boolean)',
 'crest_commands.lookup_fictional_owner_funding_correction(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid)',
 'crest_commands.lookup_fictional_owner_funding_restoration(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid)',
 'crest_commands.retire_fictional_owner_funding_correction(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,uuid,text)',
 'crest_commands.retire_fictional_owner_funding_restoration(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,uuid,text)',
 'crest_commands.read_fictional_owner_return_review(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,date,uuid)',
 'crest_commands.reverse_fictional_owner_capital_return(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,date,text,jsonb,jsonb,jsonb,text,boolean)',
 'crest_commands.lookup_fictional_owner_capital_return_reversal(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid)',
 'crest_commands.retire_fictional_owner_capital_return_reversal(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,text)'] LOOP
  routine:=to_regprocedure(signature);
  IF routine IS NULL OR NOT EXISTS(SELECT FROM pg_proc WHERE oid=routine AND proowner='crest_finance_account_owner'::regrole AND prosecdef AND encode(sha256(convert_to(replace(prosrc,E'\r\n',E'\n'),'UTF8')),'hex')=body_pins->>signature)
   OR has_function_privilege('crest_web',routine,'EXECUTE') OR has_function_privilege('crest_export',routine,'EXECUTE')
   OR has_function_privilege('crest_finance_preview',routine,'EXECUTE')
   OR EXISTS(SELECT FROM pg_proc p CROSS JOIN LATERAL aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) a WHERE p.oid=routine AND a.grantee=0 AND a.privilege_type='EXECUTE')
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_RUNTIME_FUNCTION_BASELINE_REQUIRED';END IF;
 END LOOP;
 IF NOT EXISTS(SELECT FROM pg_proc WHERE oid=to_regprocedure('crest_commands.record_posted_finance_export_access_v153(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,integer,text,text,text,text,integer)') AND proowner='crest_command_owner'::regrole AND prosecdef
  AND encode(sha256(convert_to(replace(prosrc,E'\r\n',E'\n'),'UTF8')),'hex')='fcf9cf146f7c8bd6bbb32fc3cd780c5816da57dd30577e7a7f3cd238cce84ebd')
 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_EXPORT153_BASELINE_REQUIRED';END IF;
END $permissions$;
SET LOCAL ROLE crest_finance_account_owner;
GRANT EXECUTE ON FUNCTION crest_commands.read_fictional_owner_money_directory(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,date,text,uuid) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.read_fictional_owner_money_history(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,date,text,uuid,bigint,bigint) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.read_fictional_owner_money_action_options(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,date) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.reimburse_fictional_owner(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,bigint,date,text,jsonb,jsonb,jsonb,text,jsonb) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.lookup_fictional_owner_repayment(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.retire_fictional_owner_repayment(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,text) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.return_fictional_owner_capital(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,bigint,date,text,jsonb,jsonb,jsonb,text,jsonb) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.lookup_fictional_owner_capital_return(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.retire_fictional_owner_capital_return(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,text) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.correct_fictional_contribution_to_owner_payable(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,uuid,date,jsonb,jsonb,text,boolean) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.correct_fictional_owner_payable_to_contribution(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,uuid,date,jsonb,jsonb,text,boolean) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.lookup_fictional_owner_funding_correction(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.lookup_fictional_owner_funding_restoration(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.retire_fictional_owner_funding_correction(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,uuid,text) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.retire_fictional_owner_funding_restoration(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,uuid,text) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.read_fictional_owner_return_review(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,date,uuid) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.reverse_fictional_owner_capital_return(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,date,text,jsonb,jsonb,jsonb,text,boolean) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.lookup_fictional_owner_capital_return_reversal(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid) TO crest_finance_preview;
GRANT EXECUTE ON FUNCTION crest_commands.retire_fictional_owner_capital_return_reversal(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,uuid,uuid,uuid,text) TO crest_finance_preview;
RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands TO crest_command_owner;
SET LOCAL ROLE crest_command_owner;
CREATE FUNCTION crest_commands.record_posted_finance_export_access_v154(credential_hash bytea,expected_session uuid,expected_actor uuid,
 expected_issuer text,expected_subject uuid,expected_provider_session uuid,provider_valid_until timestamptz,requested_business uuid,
 expected_epoch uuid,source_version integer,app_release text,observed_at text,manifest_digest text,archive_digest text,archive_bytes integer)
RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $handoff$
DECLARE operation uuid:=gen_random_uuid(); event uuid; scope jsonb; receipt jsonb; recorded timestamptz; observed timestamptz;
BEGIN
 IF expected_epoch IS NULL OR source_version IS NULL OR source_version<>154
   OR app_release IS NULL OR app_release!~'^[a-f0-9]{40}$' OR observed_at IS NULL
   OR observed_at!~'^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}(\.[0-9]{1,6})?\+00:00$'
   OR manifest_digest IS NULL OR manifest_digest!~'^[a-f0-9]{64}$' OR archive_digest IS NULL OR archive_digest!~'^[a-f0-9]{64}$'
   OR archive_bytes IS NULL OR archive_bytes NOT BETWEEN 1 AND 8388608 THEN
  RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CREST_POSTED_FINANCE_EXPORT_INPUT_REQUIRED';
 END IF;
 observed:=observed_at::timestamptz;
 IF NOT isfinite(observed) OR observed>clock_timestamp() OR observed<=clock_timestamp()-interval '2 minutes' THEN
  RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='CREST_POSTED_FINANCE_EXPORT_INPUT_REQUIRED';
 END IF;
 PERFORM crest_commands.lock_source_export_download_context($1,$2,$3,$4,$5,$6,$7,$8);
 PERFORM crest_commands.lock_source_export_authority($1,$2,$3,$4,$5,$6,$7,$8,expected_epoch);
 PERFORM set_config('crest.business_id',requested_business::text,true),set_config('crest.actor_id',expected_actor::text,true),
   set_config('crest.operation_id',operation::text,true);
 scope:=jsonb_build_object('profile','crest.posted-finance-source.v28','sourceSchemaVersion',source_version,
   'appReleaseId',app_release,'businessId',requested_business,'actorId',expected_actor,'recoveryEpoch',expected_epoch,
   'observedAt',observed_at,'manifestSha256',manifest_digest,'archiveSha256',archive_digest,'archiveBytes',archive_bytes);
 INSERT INTO crest_private.operations(business_id,operation_id,actor_id,command_type,schema_version,recovery_epoch,payload_hash,created_by,origin)
 VALUES(requested_business,operation,expected_actor,'finance.export_access',1,expected_epoch,
  encode(sha256(convert_to(scope::text,'UTF8')),'hex'),expected_actor,'manual');
 INSERT INTO crest_private.audit_events(business_id,operation_id,actor_id,created_by,entity_kind,entity_id,entity_version,action,delta,origin)
 VALUES(requested_business,operation,expected_actor,expected_actor,'finance_export_accesses',operation,1,'authorized_handoff',
  jsonb_build_object('schemaVersion',1,'before',NULL,'after',scope),'manual') RETURNING id,recorded_at INTO event,recorded;
 receipt:=jsonb_build_object('schemaVersion',1,'state','authorized_handoff','operationId',operation,'auditEventId',event,
  'recordedAt',to_char(recorded AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"'),'scope',scope);
 UPDATE crest_private.operations SET state='committed',result_schema_version=1,result=receipt
 WHERE business_id=requested_business AND operation_id=operation AND actor_id=expected_actor;
 PERFORM crest_commands.finish_source_export_foreground_activity($1,$2,$3,$4,$5,$6,$7,$8,expected_epoch,operation);
 RETURN receipt;
END $handoff$;
REVOKE ALL ON FUNCTION crest_commands.record_posted_finance_export_access_v154(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,integer,text,text,text,text,integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_commands.record_posted_finance_export_access_v154(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,integer,text,text,text,text,integer) TO crest_web;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_command_owner;
