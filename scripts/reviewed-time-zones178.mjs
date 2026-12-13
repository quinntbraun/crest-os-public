import { reviseFunction } from './reviewed-function177.mjs';

// This is a performance hint only. Unlisted names continue through the exact
// original PostgreSQL catalog test (including its original case rules).
const frequentZones = ['UTC', 'America/Indianapolis', 'America/Indiana/Indianapolis', 'America/New_York'];
const quick = frequentZones.map((name) => "'" + name + "'").join(', ');
const quoteZone = "EXISTS(SELECT 1 FROM pg_timezone_names WHERE lower(name)=lower(c->>'timezone'))";
const reads = [
  ['valid_quote_draft_payload_v1(jsonb)', "c->>'timezone'", quoteZone],
  ['valid_quote_cancellation_payload(jsonb)', "c->>'timezone'", quoteZone],
  [
    'valid_appointment_hold_payload(jsonb)',
    "body->>'timezone'",
    "EXISTS(SELECT 1 FROM pg_timezone_names WHERE name=body->>'timezone')",
  ],
  [
    'validate_appointment_hold_append()',
    'NEW.timezone',
    'EXISTS(SELECT 1 FROM pg_timezone_names WHERE name=NEW.timezone)',
  ],
  [
    'validate_accounting_period_start()',
    'NEW.time_zone',
    'EXISTS(SELECT FROM pg_timezone_names WHERE name=NEW.time_zone)',
  ],
  [
    'verify_issued_invoice_source()',
    'issued.time_zone',
    'EXISTS(SELECT FROM pg_timezone_names WHERE name=issued.time_zone)',
  ],
];

export function reviewedTimeZones() {
  const preflight = `RESET ROLE;
SET LOCAL search_path=pg_catalog;
DO $zones$
BEGIN
 IF (SELECT count(DISTINCT name) FROM pg_catalog.pg_timezone_names WHERE name IN (${quick})) <> ${frequentZones.length}
 THEN RAISE EXCEPTION USING ERRCODE='55000', MESSAGE='TIME_ZONE_CATALOG_REVIEW_REQUIRED'; END IF;
END $zones$;
`;
  return (
    preflight +
    reads
      .map(([signature, zone, previous]) =>
        reviseFunction('crest_private.' + signature, [
          [previous, `(CASE WHEN (${zone}) IN (${quick}) THEN true ELSE ${previous} END)`],
        ]),
      )
      .join('\n')
  );
}
