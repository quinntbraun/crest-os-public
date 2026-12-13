import { quoteDollarsInput, quotePercentInput } from '../commercial/quote-pricing.ts';
import { check, exact, instant, integer, note, oneOf, optionalNote, uuid } from './field-values.ts';
export type DiscountPreset = Readonly<{
  label: string;
  kind: 'fixed' | 'percent';
  amount: string;
  active: boolean;
}>;
export type Preferences = Readonly<{
  displayName: string | null;
  phone: string | null;
  email: string | null;
  address: string | null;
  website: string | null;
  reviewUrl: string | null;
  reviewTemplate: string | null;
  arrivalTemplate: string | null;
  bookingTemplate: string | null;
  methods: readonly string[];
  discounts: readonly DiscountPreset[];
}>;
export const emptyPreferences: Preferences = Object.freeze({
  displayName: null,
  phone: null,
  email: null,
  address: null,
  website: null,
  reviewUrl: null,
  reviewTemplate: null,
  arrivalTemplate: null,
  bookingTemplate: null,
  methods: Object.freeze([]),
  discounts: Object.freeze([]),
});
export const defaultReviewCopy =
  'Thank you for choosing Crest Detailing. We would appreciate an honest review: {review_url}';
export const defaultArrivalCopy = "I'm on the way for your detailing appointment. {eta}";
export function validWebAddress(value: unknown): value is string | null {
  if (value === null) return true;
  if (
    !note(value, 2048) ||
    !/^https:\/\/[a-zA-Z0-9](?:[A-Za-z0-9.-]*[a-zA-Z0-9])?(?:[/?#][^\s\\]*)?$/.test(value)
  )
    return false;
  try {
    const url = new URL(value);
    return !!url.hostname && !url.username && !url.password && !url.port && url.protocol === 'https:';
  } catch {
    return false;
  }
}
function template(text: unknown, tag: string): text is string | null {
  if (text === null) return true;
  return note(text, 1200) && text.includes(tag) && !/[{}]/.test(text.replace(tag, ''));
}
export function validDiscountAmount(kind: DiscountPreset['kind'], amount: string) {
  try {
    return kind === 'fixed'
      ? BigInt(quoteDollarsInput(amount)) > 0n
      : quotePercentInput(amount) !== '0.00000000';
  } catch {
    return false;
  }
}
function unique(values: readonly string[]) {
  return values.length === new Set(values.map((v) => v.toLowerCase())).size;
}
export function preferences(v: unknown): Preferences {
  check(
    exact(v, Object.keys(emptyPreferences)) &&
      optionalNote(v.displayName, 160) &&
      optionalNote(v.address, 500) &&
      optionalNote(v.phone, 60) &&
      (v.phone === null || (/^[+0-9() ./#x-]+$/.test(v.phone) && /[0-9]/.test(v.phone))) &&
      optionalNote(v.email, 254) &&
      (v.email === null || /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v.email)) &&
      validWebAddress(v.website) &&
      validWebAddress(v.reviewUrl) &&
      template(v.reviewTemplate, '{review_url}') &&
      template(v.arrivalTemplate, '{eta}') &&
      template(v.bookingTemplate, '{appointment}') &&
      Array.isArray(v.methods) &&
      v.methods.length <= 20 &&
      v.methods.every((m: unknown) => note(m, 80)) &&
      unique(v.methods) &&
      Array.isArray(v.discounts) &&
      v.discounts.length <= 50,
  );
  const discounts = v.discounts.map((d: unknown) => {
    check(
      exact(d, ['label', 'kind', 'amount', 'active']) &&
        note(d.label, 80) &&
        oneOf(d.kind, ['fixed', 'percent']) &&
        note(d.amount, 24) &&
        validDiscountAmount(d.kind, d.amount) &&
        typeof d.active === 'boolean',
    );
    return { label: d.label, kind: d.kind, amount: d.amount, active: d.active };
  });
  check(unique(discounts.map((item) => item.label)));
  return {
    displayName: v.displayName,
    address: v.address,
    phone: v.phone,
    email: v.email,
    website: v.website,
    reviewUrl: v.reviewUrl,
    reviewTemplate: v.reviewTemplate,
    arrivalTemplate: v.arrivalTemplate,
    bookingTemplate: v.bookingTemplate,
    methods: v.methods,
    discounts,
  };
}
export function validBusinessVersion(v: unknown): v is string {
  return typeof v === 'string' && /^[1-9][0-9]{0,18}$/.test(v) && BigInt(v) <= 9223372036854775807n;
}
export function preferenceChange(v: unknown) {
  check(
    exact(v, ['action', 'revision', 'businessVersion', 'timezone', 'preferences', 'reason']) &&
      v.action === 'update' &&
      integer(v.revision, 999999999, 0) &&
      validBusinessVersion(v.businessVersion) &&
      note(v.timezone, 128) &&
      note(v.reason, 500),
  );
  const next = preferences(v.preferences);
  check(new TextEncoder().encode(JSON.stringify(next)).length <= 31744);
  return {
    action: v.action,
    revision: v.revision,
    businessVersion: v.businessVersion,
    timezone: v.timezone,
    preferences: next,
    reason: v.reason,
  } as const;
}
export type PreferenceChange = ReturnType<typeof preferenceChange>;
export function preferenceVersion(v: unknown, revision: number | null) {
  if (v === null) {
    check(revision === null);
    return null;
  }
  check(
    exact(v, [
      'revision',
      'effectiveAt',
      'operationId',
      'businessVersion',
      'legalName',
      'timezone',
      'reason',
      'preferences',
    ]) &&
      integer(v.revision) &&
      (revision === null || revision === v.revision) &&
      instant(v.effectiveAt) &&
      uuid(v.operationId) &&
      validBusinessVersion(v.businessVersion) &&
      note(v.legalName, 500) &&
      note(v.timezone, 128) &&
      note(v.reason, 500),
  );
  return {
    revision: v.revision,
    effectiveAt: v.effectiveAt,
    operationId: v.operationId,
    businessVersion: v.businessVersion,
    legalName: v.legalName,
    timezone: v.timezone,
    reason: v.reason,
    preferences: preferences(v.preferences),
  };
}
export function ownerProfile(v: unknown, businessId: string, revision: number | null) {
  check(
    exact(v, [
      'schemaVersion',
      'businessId',
      'legalName',
      'businessVersion',
      'timezone',
      'recentMs',
      'zoneEditable',
      'version',
    ]) &&
      v.schemaVersion === 1 &&
      uuid(businessId) &&
      v.businessId === businessId &&
      note(v.legalName, 500) &&
      validBusinessVersion(v.businessVersion) &&
      note(v.timezone, 128) &&
      integer(v.recentMs, 900000, 0) &&
      typeof v.zoneEditable === 'boolean' &&
      (revision === null || !v.zoneEditable),
  );
  const saved = preferenceVersion(v.version, revision);
  if (saved) {
    check(BigInt(saved.businessVersion) <= BigInt(v.businessVersion));
    if (v.businessVersion === saved.businessVersion)
      check(v.legalName === saved.legalName && v.timezone === saved.timezone);
  }
  return {
    schemaVersion: 1,
    businessId,
    legalName: v.legalName,
    businessVersion: v.businessVersion,
    timezone: v.timezone,
    recentMs: v.recentMs,
    zoneEditable: v.zoneEditable,
    version: saved,
  } as const;
}
export type OwnerProfile = ReturnType<typeof ownerProfile>;
