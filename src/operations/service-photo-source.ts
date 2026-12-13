import 'server-only';
import { parsePhotoMetadata } from './dropoff-photo-workflow.ts';
import { mediaTypes, maxPhotoBytes, parsePhotoRevision } from './service-photo-contract.ts';
import { check, hash, integer, instant, micros, oneOf, uuid } from './field-values.ts';

type RecordRow = Readonly<Record<string, unknown>>;
const number = (v: unknown) => {
  const n = typeof v === 'string' && /^[1-9][0-9]{0,9}$/.test(v) ? Number(v) : v;
  check(integer(n));
  return n;
};
function audit(row: RecordRow, business: string) {
  check(row.business_id === business && uuid(row.operation_id) && uuid(row.created_by));
}
function revision(row: RecordRow) {
  const seq = number(row.revision);
  check(row.previous_revision === null ? seq === 1 : number(row.previous_revision) === seq - 1);
  check(typeof row.job_wide === 'boolean' || row.job_wide === 'true' || row.job_wide === 'false');
  return parsePhotoRevision({
    id: row.id,
    revision: seq,
    state: row.state,
    action: row.action,
    category: row.category,
    caption: row.caption,
    reason: row.reason,
    subject: {
      jobId: row.job_id,
      jobWide: row.job_wide === true || row.job_wide === 'true',
      leadId: row.lead_id,
      familyId: row.family_id,
      jobVehicleId: row.job_vehicle_id,
    },
    vehicleId: row.vehicle_id,
    recordedAt: row.recorded_at,
  });
}

const unchanged = [
  'lead_id',
  'family_id',
  'job_id',
  'vehicle_id',
  'job_vehicle_id',
  'job_wide',
  'category',
  'caption',
];

// Validate either the canonical SQL text projection or private JSONB rows.
// An archived original is still evidence. A failed reservation never becomes
// a verified file merely because a staging object exists.
export function servicePhotoSource(
  business: string,
  attempt: RecordRow,
  original: RecordRow | null,
  history: readonly RecordRow[],
) {
  const { id, declared_type, dispatch_id, expected_sha256, reserved_at, captured_at } = attempt;
  const size = number(attempt.byte_size);
  audit(attempt, business);
  check(
    uuid(business) &&
      uuid(id) &&
      uuid(dispatch_id) &&
      hash(expected_sha256) &&
      uuid(attempt.recovery_epoch) &&
      oneOf(declared_type, mediaTypes) &&
      size <= maxPhotoBytes &&
      instant(reserved_at) &&
      (captured_at === null || instant(captured_at)),
  );
  check(history.length > 0);
  const ordered = history.slice().sort((a, b) => number(a.revision) - number(b.revision));
  const events = new Set<string>();
  let prior: RecordRow | null = null,
    verified = false;
  for (const [index, row] of ordered.entries()) {
    audit(row, business);
    const item = revision(row);
    check(row.photo_id === id && item.revision === index + 1 && !events.has(item.id));
    events.add(item.id);
    if (prior === null) {
      check(
        item.action === 'reserve' &&
          row.operation_id === attempt.operation_id &&
          row.created_by === attempt.created_by &&
          item.recordedAt === reserved_at,
      );
    } else {
      if (item.action === 'edit') {
        check(
          prior.state === 'available' &&
            (!prior.lead_id || prior.lead_id === row.lead_id) &&
            (!prior.family_id || prior.family_id === row.family_id),
        );
      } else {
        check(unchanged.every((k) => row[k] === prior?.[k]));
        if (item.action === 'archive') check(prior.state !== 'archived');
        else if (item.action === 'restore') check(prior.state === 'archived' && verified);
        else {
          check(prior.state === 'pending' && index === 1);
          const elapsed = micros(item.recordedAt) - micros(reserved_at);
          check(elapsed >= 0n && elapsed < 600000000n);
          if (item.action === 'publish') {
            check(
              original &&
                original.operation_id === row.operation_id &&
                original.created_by === row.created_by &&
                original.verified_at === item.recordedAt,
            );
            verified = true;
          }
        }
      }
    }
    prior = row;
  }
  check(verified === (original !== null));
  const last = revision(ordered.at(-1)!);
  const reservation = {
    id,
    dispatchId: dispatch_id,
    contentType: declared_type,
    byteSize: size,
    reservedAt: reserved_at,
    last,
  };
  if (!original) return { ...reservation, original: null };
  audit(original, business);
  check(
    typeof original.validation_version === 'string' &&
      original.photo_id === id &&
      original.sha256 === expected_sha256 &&
      instant(original.verified_at),
  );
  const values: Record<string, unknown> = {};
  for (const key of ['detected_type', 'sha256', 'validation_version', 'preview_sha256'])
    values[key] = original[key];
  for (const key of [
    'byte_size',
    'width',
    'height',
    'display_width',
    'display_height',
    'bit_depth',
    'preview_byte_size',
    'preview_width',
    'preview_height',
  ])
    values[key] = original[key] === null ? null : number(original[key]);
  const metadata = parsePhotoMetadata(values, { declared_type, byte_size: size });
  return {
    ...reservation,
    original: {
      ...metadata,
      validation_version: original.validation_version,
      verifiedAt: original.verified_at,
    },
  };
}
