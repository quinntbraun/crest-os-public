import { check, exact, hash, instant, integer, note, optionalId, oneOf, uuid } from './field-values.ts';

const maximum = 9223372036854775807n;
const quantity = (x: unknown): x is string =>
  typeof x === 'string' && /^(0|[1-9][0-9]{0,18})$/.test(x) && BigInt(x) <= maximum;
const measure = (x: unknown, max = 2147483647): x is number | null => x === null || integer(x, max, 0);
const maxMinutes = Math.floor(2147483647 / 60);
export const treatments = ['included', 'waived', 'explicit', 'embedded'] as const;
export type Treatment = (typeof treatments)[number];
export type TravelChoice = Readonly<{
  familyId: string;
  revisionId: string;
  contentVersion: string;
  contentHash: string;
  revision: number;
  origin: string | null;
  source: string | null;
  departure: string | null;
  oneWayMinutes: number | null;
  roundTripMinutes: number | null;
  oneWayHundredths: number | null;
  roundTripHundredths: number | null;
  longDriveChecked: boolean;
  treatment: Treatment;
  lineKey: string | null;
  cents: string;
  reason: string;
}>;
export const travelFields = [
  'familyId',
  'revisionId',
  'contentVersion',
  'contentHash',
  'revision',
  'origin',
  'source',
  'departure',
  'oneWayMinutes',
  'roundTripMinutes',
  'oneWayHundredths',
  'roundTripHundredths',
  'longDriveChecked',
  'treatment',
  'lineKey',
  'cents',
  'reason',
] as const;
export function travelChoice(v: unknown): TravelChoice {
  check(
    exact(v, travelFields) &&
      uuid(v.familyId) &&
      uuid(v.revisionId) &&
      hash(v.contentHash) &&
      quantity(v.contentVersion) &&
      v.contentVersion !== '0' &&
      integer(v.revision, 2147483646, 0),
  );
  check(
    measure(v.oneWayMinutes, maxMinutes) &&
      measure(v.roundTripMinutes, maxMinutes) &&
      measure(v.oneWayHundredths) &&
      measure(v.roundTripHundredths),
  );
  const {
    oneWayMinutes: minutes,
    roundTripMinutes: round,
    oneWayHundredths: miles,
    roundTripHundredths: both,
  } = v;
  check(
    (minutes === null || round === null || minutes <= round) &&
      (miles === null || both === null || miles <= both),
  );
  check(v.longDriveChecked === (minutes !== null && minutes > 35));
  if ([minutes, round, miles, both].every((n) => n === null))
    check(v.origin === null && v.source === null && v.departure === null);
  else check(note(v.origin, 2000) && note(v.source, 500) && note(v.departure, 500));
  check(oneOf(v.treatment, treatments) && quantity(v.cents) && optionalId(v.lineKey) && note(v.reason, 1000));
  check(
    (v.treatment === 'included' || v.treatment === 'waived') === (v.cents === '0') &&
      (v.lineKey === null) === (v.cents === '0'),
  );
  return v as TravelChoice;
}
export const travelQueryKeys = ['revisionId', 'revision'] as const;
export type TravelQuery = Readonly<{ revisionId: string; revision: number | null }>;
export function travelQuery(v: unknown): TravelQuery {
  check(exact(v, travelQueryKeys) && uuid(v.revisionId) && (v.revision === null || integer(v.revision)));
  return { revisionId: v.revisionId, revision: v.revision };
}
const columns =
  'business_id family_id revision_id revision previous_revision content_version content_hash destination origin_text estimate_source departure_assumption one_way_seconds round_trip_seconds one_way_hundredths round_trip_hundredths reviewed_long_drive treatment stable_line_key line_description line_gross_cents amount_cents reason recorded_at operation_id created_by'.split(
    ' ',
  );
function minutes(v: unknown) {
  if (v === null) return null;
  check(integer(v, 2147483647, 0) && v % 60 === 0);
  return v / 60;
}
function quoteText(v: unknown, max: number): v is string {
  return (
    typeof v === 'string' &&
    !!v.trim() &&
    [...v].length <= max &&
    [...v].every((character) => {
      const n = character.codePointAt(0)!;
      return (n >= 32 && n !== 127 && (n < 0xd800 || n > 0xdfff)) || n === 9 || n === 10 || n === 13;
    })
  );
}
export function travelSnapshot(v: unknown, businessId: string) {
  check(
    exact(v, columns) &&
      v.business_id === businessId &&
      uuid(v.operation_id) &&
      uuid(v.created_by) &&
      instant(v.recorded_at) &&
      integer(v.revision) &&
      v.previous_revision === (v.revision === 1 ? null : v.revision - 1) &&
      quoteText(v.destination, 4000),
  );
  const choice = travelChoice({
    familyId: v.family_id,
    revisionId: v.revision_id,
    contentVersion: v.content_version,
    contentHash: v.content_hash,
    revision: v.revision - 1,
    origin: v.origin_text,
    source: v.estimate_source,
    departure: v.departure_assumption,
    oneWayMinutes: minutes(v.one_way_seconds),
    roundTripMinutes: minutes(v.round_trip_seconds),
    oneWayHundredths: v.one_way_hundredths,
    roundTripHundredths: v.round_trip_hundredths,
    longDriveChecked: v.reviewed_long_drive,
    treatment: v.treatment,
    lineKey: v.stable_line_key,
    cents: v.amount_cents,
    reason: v.reason,
  });
  const description = v.line_description,
    gross = v.line_gross_cents;
  if (choice.lineKey === null) check(description === null && gross === null);
  else
    check(
      quoteText(description, 200) &&
        quantity(gross) &&
        BigInt(choice.cents) <= BigInt(gross) &&
        (choice.treatment !== 'explicit' || gross === choice.cents),
    );
  return {
    choice,
    revision: v.revision,
    operationId: v.operation_id,
    actorId: v.created_by,
    recordedAt: v.recorded_at,
    destination: v.destination,
    description: description as string | null,
    gross: gross as string | null,
  };
}
export type TravelSnapshot = ReturnType<typeof travelSnapshot>;
export function travelPage(v: unknown, business: string, query: TravelQuery) {
  check(
    exact(v, ['businessId', 'revisionId', 'decision']) &&
      v.businessId === business &&
      v.revisionId === query.revisionId,
  );
  const snapshot = v.decision === null ? null : travelSnapshot(v.decision, business);
  check(
    (!snapshot || snapshot.choice.revisionId === query.revisionId) &&
      (query.revision === null || snapshot?.revision === query.revision),
  );
  return v as Readonly<{ businessId: string; revisionId: string; decision: unknown }>;
}
