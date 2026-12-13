-- HELD historical period pins vs fresh posting eligibility, ACCOUNTING3/4.1.
-- Old sources retain their recorded generation. New inserts must still cite
-- the latest open generation under the same business finance-control lock.
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
GRANT CREATE ON SCHEMA crest_private TO crest_finance_integrity_owner,crest_finance_account_owner;
RESET ROLE;
SET LOCAL ROLE crest_finance_integrity_owner;
CREATE FUNCTION crest_private.recorded_financial_period_valid(business uuid,period uuid,zone text,on_date date,generation bigint,reopened bigint)
RETURNS boolean LANGUAGE sql STABLE SET search_path=pg_catalog,pg_temp SET row_security=on AS $period$
 SELECT coalesce($5>=0 AND $5%2=0 AND $6 IS NOT DISTINCT FROM nullif($5,0)
 AND EXISTS(SELECT FROM crest.accounting_periods p WHERE(p.business_id,p.id,p.time_zone)=($1,$2,$3) AND $4 BETWEEN p.starts_on AND p.through_on)
 AND($5=0 OR EXISTS(SELECT FROM crest.accounting_period_locks l WHERE(l.business_id,l.period_id,l.generation,l.state)=($1,$2,$5,'reopened'))),false);
$period$;
REVOKE ALL ON FUNCTION crest_private.recorded_financial_period_valid(uuid,uuid,text,date,bigint,bigint) FROM PUBLIC;
-- Only reviewed retained-source verifiers are changed. Live selectors/read
-- generations and all non-period source/journal/audit predicates are retained.
DO $pins$
DECLARE fn record;definition text;needle text;selected_needle text;event_alias text;replacement text;patched integer:=0;
 pattern text:=$pattern$(?s)((e|event)\.period_generation\s*(=|<>)\s*coalesce\(\(SELECT max\((?:[a-z]+\.)?generation\).*?FROM crest\.accounting_period_locks.*?\),\s*0\))$pattern$;
 needles text[]:=ARRAY[
$needle$event.period_generation=coalesce((SELECT max(l.generation) FROM crest.accounting_period_locks l
    WHERE (l.business_id,l.period_id)=(p.business_id,p.id)),0)$needle$,
$needle$e.period_generation=coalesce((SELECT max(l.generation) FROM crest.accounting_period_locks l
     WHERE l.business_id=ap.business_id AND l.period_id=ap.id),0)$needle$,
$needle$e.period_generation=coalesce((SELECT max(h.generation) FROM crest.accounting_period_locks h
      WHERE h.business_id=period.business_id AND h.period_id=period.id),0)$needle$,
$needle$e.period_generation=coalesce((SELECT max(h.generation) FROM crest.accounting_period_locks h
     WHERE h.business_id=p.business_id AND h.period_id=p.id),0)$needle$,
$needle$e.period_generation=coalesce((SELECT max(h.generation) FROM crest.accounting_period_locks h
     WHERE h.business_id=period.business_id AND h.period_id=period.id),0)$needle$,
$needle$e.period_generation=coalesce((SELECT max(h.generation) FROM crest.accounting_period_locks h
    WHERE (h.business_id,h.period_id)=(period.business_id,period.id)),0)$needle$,
$needle$event.period_generation<>coalesce((SELECT max(l.generation)
   FROM crest.accounting_period_locks l WHERE l.business_id=business AND l.period_id=period.id),0)$needle$,
$needle$e.period_generation=coalesce((SELECT max(k.generation) FROM crest.accounting_period_locks k WHERE(k.business_id,k.period_id)=(p.business_id,p.id)),0)$needle$,
$needle$e.period_generation=coalesce((SELECT max(generation) FROM crest.accounting_period_locks WHERE business_id=business AND period_id=p.id),0)$needle$];
 approved text[]:=ARRAY[
 'verify_invoice_posting','verify_direct_receipt','verify_direct_receipt_without_fee','verify_direct_receipt_with_fee',
 'verify_same_day_expense','verify_dedicated_same_day_expense','verify_fictional_unapplication','verify_fictional_fund_application','verify_fictional_tip_realization',
 'verify_fictional_invoice_credit','verify_fictional_service_refund','verify_fictional_excess_return','verify_fictional_tip_return','verify_fictional_collection_failure',
 'verify_fictional_refund_transfer_adjustment','verify_collection_failure_held_recredit','verify_collection_failure_settlement',
 'verify_opening_posting','verify_business_transfer','verify_opening_transfer_settlement','verify_money_account_fee',
 'verify_owner_custody_receipt','verify_owner_custody_receipt_without_fee','verify_owner_custody_receipt_with_fee',
 'verify_owner_custody_same_day_expense','verify_unmixed_custody_same_day_expense','verify_mixed_owner_expense',
 'verify_owner_repayment','verify_owner_reimbursement_only','verify_owner_capital_return',
 'verify_owner_funding_correction','verify_owner_funding_conversion_only','verify_owner_funding_restoration'];
BEGIN
 FOR fn IN SELECT p.oid,p.proname,p.proowner,p.prorettype,p.proargtypes FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
 WHERE n.nspname='crest_private' AND left(p.proname,7)='verify_' AND p.prokind='f' ORDER BY p.proname LOOP
  definition:=pg_get_functiondef(fn.oid);
  IF NOT definition~*pattern THEN CONTINUE;END IF;
  IF fn.proname<>ALL(approved) OR fn.proowner<>'crest_finance_integrity_owner'::regrole OR fn.prorettype<>'void'::regtype OR oidvectortypes(fn.proargtypes)<>'uuid, uuid'
   THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='FINANCIAL_RECORDED_PERIOD_SIGNATURE_REQUIRED',CONSTRAINT=fn.proname;END IF;
  selected_needle:=NULL;
  FOREACH needle IN ARRAY needles LOOP
   IF strpos(definition,needle)>0 THEN
    IF selected_needle IS NOT NULL OR (length(definition)-length(replace(definition,needle,'')))/length(needle)<>1
     THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='FINANCIAL_RECORDED_PERIOD_SINGLE_PREDICATE_REQUIRED',CONSTRAINT=fn.proname;END IF;
    selected_needle:=needle;
   END IF;
  END LOOP;
  IF selected_needle IS NULL THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='FINANCIAL_RECORDED_PERIOD_PREDICATE_REQUIRED',CONSTRAINT=fn.proname;END IF;
  event_alias:=CASE WHEN left(selected_needle,6)='event.' THEN 'event' ELSE 'e' END;
  replacement:='crest_private.recorded_financial_period_valid('||event_alias||'.business_id,'||event_alias||'.period_id,'||event_alias||'.time_zone,'||event_alias||'.effective_on,'||event_alias||'.period_generation,'||event_alias||'.reopened_generation)';
  IF strpos(selected_needle,'<>')>0 THEN replacement:='(NOT '||replacement||')';END IF;
  BEGIN
   EXECUTE replace(definition,selected_needle,replacement);
  EXCEPTION WHEN OTHERS THEN
   RAISE EXCEPTION USING ERRCODE=SQLSTATE,MESSAGE='FINANCIAL_PERIOD_SOURCE_REWRITE_REQUIRED',CONSTRAINT=fn.proname;
  END;
  patched:=patched+1;
 END LOOP;
 IF patched<20 OR patched>cardinality(approved) THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='FINANCIAL_RECORDED_PERIOD_COVERAGE_REQUIRED';END IF;
END $pins$;
RESET ROLE;
SET LOCAL ROLE crest_finance_account_owner;
CREATE FUNCTION crest_private.lock_financial_period_change() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $lock$
BEGIN
 IF NEW.business_id IS DISTINCT FROM nullif(current_setting('crest.business_id',true),'')::uuid THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='FINANCIAL_PERIOD_CONTEXT_REQUIRED';END IF;
 PERFORM f.id FROM crest_private.finance_controls f WHERE f.business_id=NEW.business_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_ACCOUNT_SETUP_REQUIRED';END IF;
 RETURN NEW;
END $lock$;
CREATE FUNCTION crest_private.guard_new_financial_period() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,pg_temp SET row_security=on AS $fresh$
DECLARE current_generation bigint;period_state text;BEGIN
 IF NEW.business_id IS DISTINCT FROM nullif(current_setting('crest.business_id',true),'')::uuid THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='FINANCIAL_PERIOD_CONTEXT_REQUIRED';END IF;
 PERFORM f.id FROM crest_private.finance_controls f WHERE f.business_id=NEW.business_id FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCE_ACCOUNT_SETUP_REQUIRED';END IF;
 SELECT coalesce(l.generation,0),l.state INTO current_generation,period_state FROM crest.accounting_periods p
 LEFT JOIN LATERAL(SELECT h.generation,h.state FROM crest.accounting_period_locks h WHERE(h.business_id,h.period_id)=(p.business_id,p.id) ORDER BY h.generation DESC LIMIT 1) l ON true
 WHERE(p.business_id,p.id,p.time_zone)=(NEW.business_id,NEW.period_id,NEW.time_zone) AND NEW.effective_on BETWEEN p.starts_on AND p.through_on;
 IF NOT FOUND OR period_state='locked' OR NEW.period_generation IS DISTINCT FROM current_generation OR current_generation%2<>0 THEN RAISE EXCEPTION USING ERRCODE='23514',MESSAGE='FINANCIAL_CURRENT_PERIOD_REQUIRED';END IF;
 -- reopened_generation is generated after BEFORE triggers; its existing FK
 -- and even-generation CHECK retain the recorded reopen link on the new row.
 RETURN NEW;
END $fresh$;
REVOKE ALL ON FUNCTION crest_private.lock_financial_period_change(),crest_private.guard_new_financial_period() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION crest_private.lock_financial_period_change(),crest_private.guard_new_financial_period() TO crest_schema_owner;
RESET ROLE;
SET LOCAL ROLE crest_schema_owner;
CREATE TRIGGER finance_period_change_lock BEFORE INSERT ON crest.accounting_period_locks FOR EACH ROW EXECUTE FUNCTION crest_private.lock_financial_period_change();
CREATE TRIGGER finance_event_current_period BEFORE INSERT ON crest.financial_events FOR EACH ROW EXECUTE FUNCTION crest_private.guard_new_financial_period();
REVOKE CREATE ON SCHEMA crest_private FROM crest_finance_integrity_owner,crest_finance_account_owner;
RESET ROLE;
