-- Schema 67 pinned these nine checks to the original custody column set.
-- The assembly verifies all 2,100 predecessor routines, owners and ACLs first.
-- Keep the fail-closed drift check in each command and change only the
-- reviewed column digest. No replacement of a missing or additional routine.
RESET ROLE;
SET LOCAL search_path=pg_catalog;
DO $field_guard$
DECLARE
  prior constant text := 'afcc9a7a4ad42648c2f29067aaa86fdb755b59d66b11256c6e1f162d96b2901b';
  reviewed constant text := 'e21dc269ee9cd1ff7e3a8d4876abfe49bf20de50388712b160e4b6f11ca5c47c';
  changed integer := 0;
  original record;
  replacement text;
BEGIN
  IF (SELECT encode(sha256(convert_to(string_agg(n.nspname||'.'||c.relname||'.'||a.attname,chr(10)
        ORDER BY (n.nspname||'.'||c.relname||'.'||a.attname) COLLATE "C"),'UTF8')),'hex')
      FROM pg_namespace n JOIN pg_class c ON c.relnamespace=n.oid JOIN pg_attribute a ON a.attrelid=c.oid
      WHERE n.nspname='crest' AND c.relkind IN ('r','p') AND a.attnum>0 AND NOT a.attisdropped)
      IS DISTINCT FROM reviewed
  THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_FIELD_COLUMNS_REQUIRED'; END IF;
  FOR original IN
    SELECT p.oid,p.proname,p.proowner,p.proacl,p.prosecdef,pg_get_functiondef(p.oid) AS definition
    FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
    WHERE n.nspname IN ('crest_commands','crest_private') AND p.prokind='f' AND strpos(p.prosrc,prior)>0
  LOOP
    IF original.proname NOT IN ('book_job','cancel_scheduled_job','cancel_unfulfilled_job','field_source_context',
         'interrupt_mobile_job','quote_amendment_accepted_source_context','quote_amendment_accepted_source_plans',
         'record_support_trip','apply_quote_amendment_acceptance')
       OR length(original.definition)-length(replace(original.definition,prior,''))<>length(prior)
    THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_FIELD_PREDECESSOR_REQUIRED'; END IF;
    replacement := replace(original.definition,prior,reviewed);
    EXECUTE replacement;
    IF NOT EXISTS(SELECT FROM pg_proc p WHERE p.oid=original.oid AND p.proowner=original.proowner
       AND p.proacl IS NOT DISTINCT FROM original.proacl AND p.prosecdef=original.prosecdef
       AND pg_get_functiondef(p.oid)=replacement)
    THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_FIELD_GUARD_REQUIRED'; END IF;
    changed := changed+1;
  END LOOP;
  IF changed<>9 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='OWNER_FIELD_ROUTINES_REQUIRED'; END IF;
END $field_guard$;
