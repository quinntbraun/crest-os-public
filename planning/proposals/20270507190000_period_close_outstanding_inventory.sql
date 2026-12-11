-- HELD150. Read only monthly timing evidence from current retained statement approvals.
RESET ROLE;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.read_fictional_period_close_outstanding_inventory(
 credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,
 period uuid,generation bigint
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $inventory$
DECLARE reconciliations jsonb;statements jsonb;body jsonb;
BEGIN
 reconciliations:=crest_commands.read_fictional_period_close_reconciliation_inventory($1,$2,$3,$4,$5,$6,$7,$8,$9,$10);
 -- The collector holds the exclusive finance fence and verifies the original
 -- approval's entire current source/ancestor chain. Retain only exact month end.
 WITH current_closing AS MATERIALIZED(
  SELECT v FROM jsonb_array_elements(reconciliations->'statements')v
  WHERE v->>'endsOn'=reconciliations->>'throughOn' AND v->'verification'->>'state'='current'
 ) SELECT coalesce(jsonb_agg(jsonb_build_object('statementId',v->>'statementId','accountId',v->>'accountId',
  'reconciliationId',v->>'latestReconciliationId','planSha256',v->'verification'->'receipt'->>'planSha256',
  'supported',r.plan->>'scope' IN('opening_dedicated_statement_review','continuous_dedicated_statement_review') AND r.plan->>'schemaVersion' IN('2','3'),
  'supportedOutstandingCents',CASE WHEN r.plan->>'scope' IN('opening_dedicated_statement_review','continuous_dedicated_statement_review') AND r.plan->>'schemaVersion' IN('2','3') THEN r.plan->'supportedOutstandingCents' ELSE 'null'::jsonb END,
  'timingItems',CASE WHEN r.plan->>'scope' IN('opening_dedicated_statement_review','continuous_dedicated_statement_review') AND r.plan->>'schemaVersion' IN('2','3') THEN r.plan->'timingItems' ELSE 'null'::jsonb END)
  ORDER BY v->>'statementId'),'[]'::jsonb) INTO statements
 FROM current_closing c JOIN crest.statement_reconciliations r ON r.business_id=business AND r.id=(v->>'latestReconciliationId')::uuid AND r.statement_id=(v->>'statementId')::uuid;
 body:=jsonb_build_object('profile','crest.period-close-outstanding-inventory.v1','reconciliations',reconciliations,'statements',statements,'completeExceptionInventory',false,'lockAuthorized',false);
 IF octet_length(body::text)>16777216 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='PERIOD_CLOSE_OUTSTANDING_CAPACITY_REQUIRED';END IF;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 RETURN body||jsonb_build_object('sourceSha256',encode(sha256(convert_to(body::text,'UTF8')),'hex'));
END $inventory$;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_period_close_outstanding_inventory(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
