-- Held165 private backup projection. No application write/command authority.
RESET ROLE;
DO $baseline$ BEGIN
 IF (SELECT count(*) FROM supabase_migrations.schema_migrations)<>164
  OR NOT EXISTS(SELECT FROM supabase_migrations.schema_migrations WHERE version='20270524185000' AND name='owner_custody_fee_report')
  OR NOT EXISTS(SELECT FROM pg_class WHERE oid='crest.owner_custody_interval_reviews'::regclass AND relowner='crest_schema_owner'::regrole AND relrowsecurity AND relforcerowsecurity)
  OR (SELECT count(*) FROM pg_attribute WHERE attrelid='crest.owner_custody_interval_reviews'::regclass AND attnum>0 AND NOT attisdropped)<>17
 THEN RAISE EXCEPTION USING ERRCODE='42501',MESSAGE='CUSTODY_INTERVAL_BACKUP_BASELINE_REQUIRED';END IF;
END $baseline$;
SET LOCAL ROLE crest_schema_owner;
GRANT SELECT ON crest.owner_custody_interval_reviews TO crest_backup_reader;
RESET ROLE;
