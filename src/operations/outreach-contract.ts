import {
  check,
  exact,
  instant,
  integer,
  note,
  oneOf,
  optionalId,
  optionalNote,
  uuid,
} from './field-values.ts';
import { customerVersion, customerDisplayName } from '../customer/customer-contract.ts';
import { validWebAddress } from './owner-preferences-contract.ts';

export const purposes = ['appointment', 'arrival', 'pickup', 'return', 'review'] as const;
export const outcomes = ['opened', 'owner_confirmed_sent', 'failed', 'skipped'] as const;
export const actions = ['prepare', 'observe', 'launch', ...outcomes] as const;
const channels = ['phone', 'email'] as const;
const scopes = ['job', 'customer', 'events', 'launches', 'observations'] as const;
const eligibleActions = ['prepared', 'launch', 'opened'] as const;
const positiveOrZero = (value: unknown): value is number => integer(value, 2147483647, 0);
const amountOrNone = (value: unknown): value is number | null => value === null || integer(value, 5);
type Purpose = (typeof purposes)[number];
type Channel = (typeof channels)[number];
export type Outcome = (typeof outcomes)[number];
export type ChangeBase = {
  jobId: string;
  sourceId: string;
  customerVersion: string;
  revision: number;
  reason: string | null;
};
export type OutreachChange = ChangeBase &
  (
    | {
        action: 'prepare';
        purpose: Purpose;
        channel: Channel;
        duplicate: boolean;
        profileRevision: number;
        contactReviewed: true;
        reviewUrl: string | null;
        etaAt: string | null;
        reason: string;
      }
    | { action: 'observe'; received: boolean; rating: number | null; reason: string }
    | { action: 'launch' | Outcome; primaryEventId: string | null; contactReviewed: boolean }
  );
const common = ['jobId', 'sourceId', 'customerVersion', 'revision', 'action', 'reason'];
export function outreachChange(v: unknown): OutreachChange {
  check(v && typeof v === 'object' && !Array.isArray(v));
  const item = v as Record<string, unknown>;
  check(
    uuid(item.jobId) &&
      uuid(item.sourceId) &&
      customerVersion(item.customerVersion) &&
      integer(item.revision, 999999999, 0) &&
      optionalNote(item.reason, 1000) &&
      oneOf(item.action, actions),
  );
  switch (item.action) {
    case 'prepare':
      check(
        exact(v, [
          ...common,
          'purpose',
          'channel',
          'duplicate',
          'profileRevision',
          'contactReviewed',
          'reviewUrl',
          'etaAt',
        ]) &&
          oneOf(v.purpose, purposes) &&
          oneOf(v.channel, channels) &&
          typeof v.duplicate === 'boolean' &&
          positiveOrZero(v.profileRevision) &&
          v.contactReviewed === true &&
          !!item.reason &&
          validWebAddress(v.reviewUrl) &&
          (v.purpose === 'review') === (v.reviewUrl !== null) &&
          (v.etaAt === null ||
            (oneOf(v.purpose, ['arrival', 'pickup', 'return']) && instant(v.etaAt) && v.etaAt.endsWith('Z'))),
      );
      break;
    case 'observe':
      check(
        exact(v, [...common, 'received', 'rating']) &&
          typeof v.received === 'boolean' &&
          amountOrNone(v.rating) &&
          (v.received || (v.rating === null && item.revision > 0)) &&
          !!item.reason,
      );
      break;
    default:
      check(
        exact(v, [...common, 'primaryEventId', 'contactReviewed']) &&
          optionalId(v.primaryEventId) &&
          (v.primaryEventId === null || item.action === 'launch') &&
          v.contactReviewed === (item.action === 'launch') &&
          (!['failed', 'skipped'].includes(item.action) || !!item.reason),
      );
  }
  return item as OutreachChange;
}

export const outreachQueryFields = ['scope', 'target', 'after'] as const;
export function outreachQuery(v: unknown) {
  check(exact(v, outreachQueryFields) && oneOf(v.scope, scopes) && uuid(v.target) && optionalId(v.after));
  return { scope: v.scope, target: v.target, after: v.after };
}
export type OutreachQuery = ReturnType<typeof outreachQuery>;
function text(value: unknown, max: number, empty = false): value is string {
  return (
    typeof value === 'string' &&
    (empty || !!value.trim()) &&
    value.length <= 2 * max &&
    [...value].length <= max &&
    !/[\p{Cc}\ud800-\udfff]/u.test(value.replace(/[\n\r\t]/g, ''))
  );
}
function recipient(v: unknown) {
  check(exact(v, ['kind', 'value']) && oneOf(v.kind, channels) && text(v.value, 512));
  return { kind: v.kind, value: v.value };
}
export type Recipient = ReturnType<typeof recipient>;
export function outreachEvent(v: unknown) {
  check(
    exact(v, ['id', 'revision', 'action', 'reason', 'recordedAt']) &&
      uuid(v.id) &&
      integer(v.revision) &&
      oneOf(v.action, ['launch', ...outcomes]) &&
      optionalNote(v.reason, 1000) &&
      instant(v.recordedAt) &&
      (!['failed', 'skipped'].includes(v.action) || v.reason !== null),
  );
  return { id: v.id, revision: v.revision, action: v.action, reason: v.reason, recordedAt: v.recordedAt };
}
export function reviewObservation(v: unknown) {
  check(
    exact(v, ['id', 'revision', 'received', 'rating', 'reason', 'recordedAt']) &&
      uuid(v.id) &&
      integer(v.revision) &&
      typeof v.received === 'boolean' &&
      amountOrNone(v.rating) &&
      (v.received || (v.revision > 1 && v.rating === null)) &&
      note(v.reason, 1000) &&
      instant(v.recordedAt),
  );
  return {
    id: v.id,
    revision: v.revision,
    received: v.received,
    rating: v.rating,
    reason: v.reason,
    recordedAt: v.recordedAt,
  };
}
function original(v: unknown) {
  if (v === null) return null;
  check(
    exact(v, ['messageId', 'eventId', 'kind', 'recipient', 'body', 'opens', 'eligible']) &&
      uuid(v.messageId) &&
      uuid(v.eventId) &&
      oneOf(v.kind, ['prepared', ...outcomes]) &&
      text(v.body, 10000) &&
      positiveOrZero(v.opens) &&
      typeof v.eligible === 'boolean' &&
      (!v.eligible || v.kind === 'prepared' || v.kind === 'opened'),
  );
  return {
    messageId: v.messageId,
    eventId: v.eventId,
    kind: v.kind,
    recipient: recipient(v.recipient),
    body: v.body,
    opens: v.opens,
    eligible: v.eligible,
  };
}
function review(v: unknown) {
  if (v === null) return null;
  check(
    exact(v, ['requestId', 'state', 'reason', 'enabled', 'url', 'duplicate', 'original', 'observation']) &&
      uuid(v.requestId) &&
      oneOf(v.state, ['prepared', 'pending', 'skipped']) &&
      (v.reason === null || text(v.reason, 1000)) &&
      typeof v.enabled === 'boolean' &&
      validWebAddress(v.url) &&
      typeof v.duplicate === 'boolean' &&
      (v.state === 'prepared') === (v.original !== null) &&
      (!v.original || v.duplicate),
  );
  return {
    requestId: v.requestId,
    state: v.state,
    reason: v.reason,
    enabled: v.enabled,
    url: v.url,
    duplicate: v.duplicate,
    original: original(v.original),
    observation: v.observation === null ? null : reviewObservation(v.observation),
  };
}
function jobContext(v: unknown, target: string) {
  check(
    exact(v, [
      'jobId',
      'customerId',
      'customerVersion',
      'customerName',
      'timezone',
      'phone',
      'email',
      'preference',
      'blocked',
      'profileRevision',
      'review',
      'latest',
    ]) &&
      v.jobId === target &&
      uuid(v.customerId) &&
      customerVersion(v.customerVersion) &&
      customerDisplayName(v.customerName) &&
      note(v.timezone, 128) &&
      (v.phone === null || text(v.phone, 512)) &&
      (v.email === null || text(v.email, 512)) &&
      (v.preference === null || text(v.preference, 200, true)) &&
      typeof v.blocked === 'boolean' &&
      positiveOrZero(v.profileRevision) &&
      positiveOrZero(v.latest),
  );
  const request = review(v.review);
  check(!v.blocked || !request?.original?.eligible);
  return {
    jobId: target,
    customerId: v.customerId,
    customerVersion: v.customerVersion,
    customerName: v.customerName,
    timezone: v.timezone,
    phone: v.phone,
    email: v.email,
    preference: v.preference,
    blocked: v.blocked,
    profileRevision: v.profileRevision,
    review: request,
    latest: v.latest,
  };
}
export type OutreachContext = ReturnType<typeof jobContext>;
export function outreachDraft(v: unknown) {
  check(
    exact(v, [
      'id',
      'jobId',
      'customerId',
      'sequence',
      'purpose',
      'trigger',
      'recipient',
      'body',
      'suppression',
      'etaAt',
      'profileRevision',
      'reason',
      'recordedAt',
      'action',
      'revision',
      'active',
      'eligible',
    ]) &&
      uuid(v.id) &&
      uuid(v.jobId) &&
      uuid(v.customerId) &&
      integer(v.sequence) &&
      oneOf(v.purpose, purposes) &&
      oneOf(v.trigger, ['automatic', 'owner']) &&
      (v.suppression === null || oneOf(v.suppression, ['opt_out', 'no_contact', 'archived', 'too_long'])) &&
      (v.etaAt === null || (oneOf(v.purpose, ['arrival', 'pickup', 'return']) && instant(v.etaAt))) &&
      positiveOrZero(v.profileRevision) &&
      optionalNote(v.reason, 1000) &&
      (v.reason === null) === (v.trigger === 'automatic') &&
      instant(v.recordedAt) &&
      oneOf(v.action, ['prepared', 'suppressed', 'launch', ...outcomes]) &&
      positiveOrZero(v.revision) &&
      typeof v.active === 'boolean' &&
      typeof v.eligible === 'boolean' &&
      (v.revision === 0) === (v.action === 'prepared' || v.action === 'suppressed') &&
      (v.body === null || text(v.body, 30000)) &&
      (v.suppression === null
        ? v.recipient !== null && v.body !== null && v.action !== 'suppressed'
        : v.recipient === null && v.body === null && v.action === 'suppressed') &&
      (!v.eligible || (v.active && oneOf(v.action, eligibleActions))),
  );
  return {
    id: v.id,
    jobId: v.jobId,
    customerId: v.customerId,
    sequence: v.sequence,
    purpose: v.purpose,
    trigger: v.trigger,
    recipient: v.recipient === null ? null : recipient(v.recipient),
    body: v.body,
    suppression: v.suppression,
    etaAt: v.etaAt,
    profileRevision: v.profileRevision,
    reason: v.reason,
    recordedAt: v.recordedAt,
    action: v.action,
    revision: v.revision,
    active: v.active,
    eligible: v.eligible,
  };
}
export type OutreachDraft = ReturnType<typeof outreachDraft>;
export function outreachPage(v: unknown, businessId: string, query: OutreachQuery) {
  const { scope, target, after } = query;
  check(
    exact(v, ['schemaVersion', 'businessId', 'scope', 'target', 'context', 'items', 'more']) &&
      v.schemaVersion === 1 &&
      v.businessId === businessId &&
      v.scope === scope &&
      v.target === target &&
      Array.isArray(v.items) &&
      v.items.length <= 6 &&
      typeof v.more === 'boolean' &&
      (!v.more || v.items.length === 6) &&
      (scope === 'job' || v.context === null),
  );
  const stub = { schemaVersion: 1 as const, businessId, target, more: v.more };
  const ids = new Set<string | null>([after]);
  for (const item of v.items) {
    check(item && typeof item === 'object' && uuid(item.id) && !ids.has(item.id));
    ids.add(item.id);
  }
  if (scope === 'observations') {
    const items = v.items.map(reviewObservation);
    check(items.every((item, i) => !i || items[i - 1]!.revision === item.revision + 1));
    return { ...stub, scope, context: null, items } as const;
  }
  if (scope === 'events' || scope === 'launches') {
    const items = v.items.map(outreachEvent);
    check(
      items.every(
        (item, i) =>
          (scope !== 'launches' || item.action === 'launch') &&
          (!i || items[i - 1]!.revision === item.revision + 1),
      ),
    );
    return { ...stub, scope, context: null, items } as const;
  }
  const context = scope === 'job' ? jobContext(v.context, target) : null;
  const items = v.items.map(outreachDraft);
  if (context) {
    if (!after) check(context.latest === (items[0]?.sequence ?? 0));
    check(
      items.every(
        (item, i) =>
          item.customerId === context.customerId &&
          item.jobId === target &&
          (!context.blocked || !item.eligible) &&
          item.sequence <= context.latest &&
          (!i || items[i - 1]!.sequence === item.sequence + 1),
      ),
    );
  } else check(items.every((item) => item.customerId === target));
  return { ...stub, scope, context, items } as const;
}
export type OutreachPage = ReturnType<typeof outreachPage>;
export type DraftPage = Extract<OutreachPage, { scope: 'job' | 'customer' }>;
