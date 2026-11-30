-- Held167 explicit suspense/unidentified-money ledger inventory. No posting or close authority.
RESET ROLE;
DO $base$ BEGIN
 IF (SELECT count(*) FROM supabase_migrations.schema_migrations)<>166 OR NOT EXISTS(SELECT FROM supabase_migrations.schema_migrations WHERE version='20270526185000' AND name='owner_custody_interval_history') THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='CLOSE_SUSPENSE_BASE_REQUIRED';END IF;
END $base$;
GRANT CREATE ON SCHEMA crest_commands TO crest_finance_account_owner;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_commands.read_fictional_period_close_suspense_inventory(
 credential bytea,session_id uuid,actor uuid,issuer text,subject uuid,provider_session uuid,valid_until timestamptz,business uuid,requested_period uuid,expected_generation bigint
) RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on SET timezone='UTC' SET datestyle='ISO, YMD' AS $inventory$
DECLARE auth jsonb;period crest.accounting_periods;generation bigint;rows jsonb;body jsonb;
BEGIN
 IF requested_period IS NULL OR expected_generation IS NULL OR expected_generation<0 THEN RAISE EXCEPTION USING ERRCODE='22023',MESSAGE='PERIOD_CLOSE_INPUT_REQUIRED';END IF;
 auth:=crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);PERFORM set_config('crest.business_id',business::text,true);
 PERFORM id FROM crest_private.finance_controls WHERE business_id=business FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_NOT_READY';END IF;
 SELECT p.* INTO period FROM crest.accounting_periods p WHERE p.business_id=business AND p.id=requested_period;
 IF NOT FOUND OR period.time_zone IS DISTINCT FROM auth->>'timezone' THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='PERIOD_CLOSE_SCOPE_REQUIRED';END IF;
 SELECT coalesce(max(l.generation),0) INTO generation FROM crest.accounting_period_locks l WHERE l.business_id=business AND l.period_id=requested_period;
 IF generation<>expected_generation THEN RAISE EXCEPTION USING ERRCODE='40001',MESSAGE='PERIOD_CLOSE_GENERATION_CONFLICT';END IF;
 -- No active/creation-date filter: archived or renamed accounts cannot hide history.
 WITH accounts AS MATERIALIZED(SELECT a.id,a.code,a.account_type,a.normal_side,a.control_kind,a.report_role,v.name,v.active,v.version FROM crest.accounts a JOIN LATERAL(SELECT r.name,r.active,r.version FROM crest.account_versions r WHERE(r.business_id,r.account_id)=(a.business_id,a.id) ORDER BY r.version DESC LIMIT 1)v ON true WHERE a.business_id=business AND a.control_kind IN('suspense_outflow','unidentified_inflow')),
 lines AS MATERIALIZED(SELECT l.id,l.account_id,j.event_id,e.effective_on,l.debit_cents,l.credit_cents FROM crest.journal_lines l JOIN accounts a ON a.id=l.account_id JOIN crest.journal_entries j ON(j.business_id,j.id)=(l.business_id,l.entry_id) JOIN crest.financial_events e ON(e.business_id,e.id)=(j.business_id,j.event_id) WHERE l.business_id=business AND e.effective_on<=period.through_on)
 SELECT coalesce(jsonb_agg(jsonb_build_object('accountId',a.id,'code',a.code,'name',a.name,'accountType',a.account_type,'normalSide',a.normal_side,'controlKind',a.control_kind,'reportRole',a.report_role,'active',a.active,'version',a.version::text,'netDebitCents',coalesce((SELECT sum(l.debit_cents::numeric-l.credit_cents) FROM lines l WHERE l.account_id=a.id),0)::text,'lines',coalesce((SELECT jsonb_agg(jsonb_build_object('lineId',l.id,'eventId',l.event_id,'effectiveOn',l.effective_on,'debitCents',l.debit_cents::text,'creditCents',l.credit_cents::text) ORDER BY l.effective_on,l.id) FROM lines l WHERE l.account_id=a.id),'[]'::jsonb)) ORDER BY a.id),'[]'::jsonb) INTO rows FROM accounts a;
 IF jsonb_array_length(rows)>512 OR (SELECT coalesce(sum(jsonb_array_length(r->'lines')),0) FROM jsonb_array_elements(rows)r)>2000 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='CLOSE_SUSPENSE_CAPACITY_REQUIRED';END IF;
 body:=jsonb_build_object('profile','crest.period-close-suspense-inventory.v1','businessId',business,'periodId',period.id,'periodGeneration',generation::text,'periodState',CASE WHEN generation%2=1 THEN 'locked' ELSE 'open' END,'startsOn',period.starts_on,'throughOn',period.through_on,'timeZone',period.time_zone,'rows',rows,'knownSuspenseAccountsRead',true,'typedResolutionSupported',false,'completeExceptionInventory',false,'lockAuthorized',false,'lockPerformed',false);
 IF octet_length(body::text)>1048000 THEN RAISE EXCEPTION USING ERRCODE='54000',MESSAGE='CLOSE_SUSPENSE_CAPACITY_REQUIRED';END IF;
 PERFORM crest_commands.read_authorized_business_context($1,$2,$3,$4,$5,$6,$7,$8);
 RETURN body||jsonb_build_object('sourceSha256',encode(sha256(convert_to(body::text,'UTF8')),'hex'));
END $inventory$;
REVOKE ALL ON FUNCTION crest_commands.read_fictional_period_close_suspense_inventory(bytea,uuid,uuid,text,uuid,uuid,timestamptz,uuid,uuid,bigint) FROM PUBLIC;
RESET ROLE;
REVOKE CREATE ON SCHEMA crest_commands FROM crest_finance_account_owner;
