import {
  check,
  exact,
  hash,
  instant,
  integer,
  micros,
  note,
  oneOf,
  optionalId,
  optionalNote,
  uuid,
} from './field-values.ts';

export const photoCategories = ['condition', 'before', 'damage', 'during', 'after', 'problem'] as const;
export const mediaTypes = ['image/jpeg', 'image/png', 'image/heic'] as const;
export const maxPhotoBytes = 25 * 1024 * 1024;
export const maxPreviewBytes = 8 * 1024 * 1024;
const scopes = [
  'lead',
  'quote',
  'job',
  'related',
  'vehicle',
  'customer',
  'attention',
  'photo',
  'history',
] as const;
export type AlbumScope = (typeof scopes)[number];
export type AlbumRequest = Readonly<{ scope: AlbumScope; target: string | null; after: string | null }>;
export type MediaType = (typeof mediaTypes)[number];
export type Category = (typeof photoCategories)[number];
export const states = {
  reserve: 'pending',
  publish: 'available',
  fail: 'failed',
  quarantine: 'quarantined',
  edit: 'available',
  archive: 'archived',
  restore: 'available',
} as const;
type Action = keyof typeof states;
export type PhotoSubject = Readonly<{
  leadId: string | null;
  familyId: string | null;
  jobId: string | null;
  jobVehicleId: string | null;
  jobWide: boolean;
}>;
export type Attribution = Readonly<{ category: Category; caption: string | null; subject: PhotoSubject }>;
type FileDigest = Readonly<{ contentType: MediaType; byteSize: number; sha256: string }>;
export type Reservation = Attribution & FileDigest & Readonly<{ capturedAt: string | null }>;
export type PhotoChange = Readonly<{ photoId: string; revision: number }> &
  (
    | Readonly<{ action: 'reserve'; detail: Reservation; reason: null }>
    | Readonly<{ action: 'edit'; detail: Attribution; reason: string }>
    | Readonly<{ action: 'archive' | 'restore'; detail: Record<string, never>; reason: string }>
  );
export type PhotoVersion = Attribution &
  Readonly<{
    id: string;
    revision: number;
    vehicleId: string | null;
    state: (typeof states)[Action];
    action: Action;
    recordedAt: string;
    reason: string | null;
  }>;
export type ServicePhoto = FileDigest &
  Readonly<{
    photoId: string;
    version: PhotoVersion;
    capturedAt: string | null;
    reservedAt: string;
    expiresAt: string;
    vehicleLabel: string | null;
    customerId: string | null;
    customerName: string | null;
    verifiedAt: string | null;
    width: number | null;
    height: number | null;
    previewSha256: string | null;
    previewBytes: number | null;
  }>;
export type PhotoVehicle = Readonly<{ id: string; vehicleId: string; label: string }>;
type Envelope = Readonly<{
  businessId: string;
  schemaVersion: 1;
  request: AlbumRequest;
  observedAt: string;
  more: boolean;
  vehicles: readonly PhotoVehicle[];
}>;
export type Album<T = ServicePhoto> = Envelope & Readonly<{ entries: readonly T[] }>;

export function albumRequest(value: unknown): AlbumRequest {
  check(
    exact(value, ['scope', 'target', 'after']) &&
      oneOf(value.scope, scopes) &&
      optionalId(value.target) &&
      optionalId(value.after) &&
      (value.scope === 'attention') === (value.target === null) &&
      (value.scope !== 'photo' || value.after === null),
  );
  return { scope: value.scope, target: value.target, after: value.after };
}
function subject(v: unknown): v is PhotoSubject {
  return (
    exact(v, ['leadId', 'familyId', 'jobId', 'jobVehicleId', 'jobWide']) &&
    optionalId(v.leadId) &&
    optionalId(v.familyId) &&
    optionalId(v.jobId) &&
    optionalId(v.jobVehicleId) &&
    !!(v.leadId || v.familyId || v.jobId) &&
    (!v.jobVehicleId || !!v.jobId) &&
    v.jobWide === (!!v.jobId && !v.jobVehicleId)
  );
}
function attribution(v: Record<string, unknown>) {
  return subject(v.subject) && oneOf(v.category, photoCategories) && optionalNote(v.caption, 500);
}
function digest(v: Record<string, unknown>) {
  return oneOf(v.contentType, mediaTypes) && integer(v.byteSize, maxPhotoBytes) && hash(v.sha256);
}
export function photoChange(v: unknown): PhotoChange {
  check(
    exact(v, ['action', 'photoId', 'revision', 'detail', 'reason']) &&
      uuid(v.photoId) &&
      integer(v.revision, 2147483646, 0),
  );
  const d = v.detail,
    fields = ['subject', 'caption', 'category'];
  if (v.action === 'reserve') {
    check(
      v.revision === 0 &&
        v.reason === null &&
        exact(d, [...fields, 'contentType', 'sha256', 'byteSize', 'capturedAt']) &&
        digest(d) &&
        attribution(d) &&
        (d.capturedAt === null ||
          (instant(d.capturedAt) && d.capturedAt === new Date(d.capturedAt).toISOString())),
    );
  } else {
    check(v.revision > 0 && note(v.reason, 600));
    if (v.action === 'edit') check(exact(d, fields) && attribution(d));
    else check((v.action === 'archive' || v.action === 'restore') && exact(d, []));
  }
  return v as PhotoChange;
}
export { version as parsePhotoRevision };
function version(v: unknown): PhotoVersion {
  check(
    exact(v, [
      'id',
      'revision',
      'state',
      'action',
      'category',
      'caption',
      'subject',
      'vehicleId',
      'recordedAt',
      'reason',
    ]) &&
      uuid(v.id) &&
      integer(v.revision) &&
      typeof v.action === 'string' &&
      Object.hasOwn(states, v.action) &&
      v.state === states[v.action as Action] &&
      attribution(v) &&
      optionalId(v.vehicleId) &&
      subject(v.subject) &&
      (v.vehicleId === null) === (v.subject.jobVehicleId === null) &&
      instant(v.recordedAt) &&
      optionalNote(v.reason, 600) &&
      (v.revision === 1) === (v.action === 'reserve') &&
      (!['publish', 'fail', 'quarantine'].includes(v.action) || v.revision === 2) &&
      (v.reason === null) === (v.action === 'reserve' || v.action === 'publish') &&
      (v.action !== 'fail' || v.reason === 'upload_mismatch') &&
      (v.action !== 'quarantine' || v.reason === 'unsafe_content'),
  );
  return v as PhotoVersion;
}
function servicePhoto(v: unknown): ServicePhoto {
  check(
    exact(v, [
      'photoId',
      'version',
      'vehicleLabel',
      'customerName',
      'customerId',
      'capturedAt',
      'reservedAt',
      'expiresAt',
      'byteSize',
      'contentType',
      'sha256',
      'verifiedAt',
      'width',
      'height',
      'previewSha256',
      'previewBytes',
    ]) &&
      uuid(v.photoId) &&
      digest(v) &&
      optionalNote(v.customerName, 1024) &&
      optionalId(v.customerId) &&
      (v.customerId === null) === (v.customerName === null) &&
      optionalNote(v.vehicleLabel, 1024) &&
      (v.capturedAt === null || instant(v.capturedAt)) &&
      instant(v.reservedAt) &&
      instant(v.expiresAt) &&
      micros(v.expiresAt) - micros(v.reservedAt) === 600000000n,
  );
  const current = version(v.version);
  check(
    (v.vehicleLabel === null) === (current.vehicleId === null) &&
      (!current.subject.jobId || v.customerId !== null) &&
      (current.action !== 'reserve' || current.recordedAt === v.reservedAt),
  );
  if (v.verifiedAt === null)
    check(
      current.state !== 'available' &&
        v.width === null &&
        v.height === null &&
        v.previewSha256 === null &&
        v.previewBytes === null,
    );
  else
    check(
      (current.state === 'available' || current.state === 'archived') &&
        instant(v.verifiedAt) &&
        micros(v.verifiedAt) >= micros(v.reservedAt) &&
        micros(v.verifiedAt) < micros(v.expiresAt) &&
        integer(v.width, 60000000) &&
        integer(v.height, 60000000) &&
        v.width * v.height <= 60000000 &&
        hash(v.previewSha256) &&
        integer(v.previewBytes, maxPreviewBytes),
    );
  return v as ServicePhoto;
}
function matches({ scope, target }: AlbumRequest, row: ServicePhoto, vehicles: Map<string, PhotoVehicle>) {
  const { subject: s, state, vehicleId } = row.version;
  switch (scope) {
    case 'lead':
      return s.leadId === target;
    case 'quote':
      return s.familyId === target;
    case 'customer':
      return row.customerId === target;
    case 'vehicle':
      return vehicleId === target;
    case 'photo':
      return row.photoId === target;
    case 'attention':
      return ['pending', 'failed', 'quarantined'].includes(state);
    case 'related':
      return !s.jobId && state === 'available';
    case 'job': {
      if (s.jobId !== target) return false;
      if (!s.jobVehicleId) return s.jobWide;
      const vehicle = vehicles.get(s.jobVehicleId);
      return vehicle && vehicle.vehicleId === vehicleId && vehicle.label === row.vehicleLabel;
    }
    default:
      return false;
  }
}

export function photoAlbum(
  v: unknown,
  request: AlbumRequest,
  businessId?: string,
): Album | Album<PhotoVersion> {
  check(
    exact(v, ['schemaVersion', 'businessId', 'request', 'observedAt', 'vehicles', 'entries', 'more']) &&
      v.schemaVersion === 1 &&
      uuid(v.businessId) &&
      (businessId === undefined || v.businessId === businessId) &&
      instant(v.observedAt) &&
      Array.isArray(v.entries) &&
      v.entries.length <= 24 &&
      typeof v.more === 'boolean' &&
      (!v.more || v.entries.length === 24) &&
      Array.isArray(v.vehicles),
  );
  const echoed = albumRequest(v.request);
  check(echoed.scope === request.scope && echoed.target === request.target && echoed.after === request.after);
  const vehicles = new Map<string, PhotoVehicle>();
  for (const entry of v.vehicles) {
    check(
      exact(entry, ['id', 'vehicleId', 'label']) &&
        uuid(entry.id) &&
        uuid(entry.vehicleId) &&
        note(entry.label, 1024) &&
        !vehicles.has(entry.id),
    );
    vehicles.set(entry.id, { id: entry.id, vehicleId: entry.vehicleId, label: entry.label });
  }
  check(vehicles.size > 0 === (request.scope === 'job' || request.scope === 'related'));
  const seen = new Set([request.after]);
  if (request.scope === 'history') {
    let previous: PhotoVersion | undefined;
    for (const entry of v.entries) {
      const row = version(entry);
      check(!seen.has(row.id) && (!previous || previous.revision === row.revision + 1));
      seen.add(row.id);
      previous = row;
    }
    check(!previous || v.more === previous.revision > 1);
    return v as Album<PhotoVersion>;
  }
  let last: ServicePhoto | undefined;
  for (const entry of v.entries) {
    const row = servicePhoto(entry);
    check(
      !seen.has(row.photoId) &&
        matches(request, row, vehicles) &&
        (!last ||
          micros(last.reservedAt) > micros(row.reservedAt) ||
          (micros(last.reservedAt) === micros(row.reservedAt) && last.photoId > row.photoId)),
    );
    last = row;
    seen.add(row.photoId);
  }
  return v as Album;
}
export function photoFileName(id: string, contentType: MediaType, preview: boolean) {
  check(uuid(id) && oneOf(contentType, mediaTypes));
  return (
    'crest-' +
    id +
    (preview
      ? '-preview.jpg'
      : contentType === 'image/heic'
        ? '.heic'
        : contentType === 'image/png'
          ? '.png'
          : '.jpg')
  );
}

export function photoAttention(v: unknown, businessId: string, jobId: string | null) {
  check(
    exact(v, [
      'schemaVersion',
      'businessId',
      'jobId',
      'observedAt',
      'pending',
      'expired',
      'failed',
      'quarantined',
    ]) &&
      v.schemaVersion === 1 &&
      uuid(businessId) &&
      optionalId(jobId) &&
      v.businessId === businessId &&
      v.jobId === jobId &&
      instant(v.observedAt) &&
      integer(v.pending, 2147483647, 0) &&
      integer(v.expired, 2147483647, 0) &&
      integer(v.failed, 2147483647, 0) &&
      integer(v.quarantined, 2147483647, 0),
  );
  return {
    businessId,
    jobId,
    observedAt: v.observedAt,
    expired: v.expired,
    pending: v.pending,
    failed: v.failed,
    quarantined: v.quarantined,
    schemaVersion: 1 as const,
  };
}
export type PhotoAttention = ReturnType<typeof photoAttention>;
