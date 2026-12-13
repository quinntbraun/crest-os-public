import { hash, check, exact, uuid, optionalId, instant, oneOf, micros } from './field-values.ts';
import { isLeadLabel } from '../customer/lead-contract.ts';
export const sources = ['quotes', 'inquiries', 'maintenance'] as const;
export type RelationshipSource = (typeof sources)[number];
export type Subject = 'customer' | 'vehicle';
export type RelationshipCursor = Readonly<{ at: string; id: string }>;
export const relationshipKeys = ['kind', 'target', 'section', 'before'] as const;
export function relationshipQuery(v: unknown) {
  check(
    exact(v, relationshipKeys) &&
      oneOf(v.kind, ['customer', 'vehicle'] as const) &&
      uuid(v.target) &&
      oneOf(v.section, sources),
  );
  check(v.before === null || (exact(v.before, ['at', 'id']) && instant(v.before.at) && uuid(v.before.id)));
  return {
    kind: v.kind,
    target: v.target,
    section: v.section,
    before: v.before as RelationshipCursor | null,
  };
}
export type RelationshipQuery = ReturnType<typeof relationshipQuery>;
function validText(x: unknown): x is string {
  return (
    typeof x === 'string' &&
    !!x.trim() &&
    [...x].length <= 200 &&
    ![...x].some((c) => c.charCodeAt(0) < 32 || c.charCodeAt(0) === 127)
  );
}
function money(v: unknown): v is string {
  return typeof v === 'string' && /^(0|[1-9][0-9]{0,18})$/.test(v) && BigInt(v) <= 9223372036854775807n;
}
export function earlier(item: RelationshipCursor, before: RelationshipCursor | null) {
  if (!before) return true;
  const difference = micros(before.at) - micros(item.at);
  return difference > 0n || (difference === 0n && item.id < before.id);
}
function item(input: unknown, query: RelationshipQuery) {
  check(input && typeof input === 'object' && !Array.isArray(input));
  const v = input as Record<string, unknown>;
  const { kind, target, section } = query;
  const keys = ['id', 'at', 'customerId'];
  check(uuid(v.id) && instant(v.at) && optionalId(v.customerId));
  const { at, id, customerId } = v;
  check(kind !== 'customer' || customerId === target);
  const base = { id, at };
  switch (section) {
    case 'quotes': {
      check(
        exact(v, [
          ...keys,
          'contentHash',
          'familyId',
          'revisionId',
          'sequence',
          'leadId',
          'kind',
          'channel',
          'title',
          'recipient',
          'totalCents',
        ]) &&
          hash(v.contentHash) &&
          uuid(v.familyId) &&
          uuid(v.revisionId) &&
          uuid(customerId) &&
          optionalId(v.leadId) &&
          oneOf(v.kind, ['initial', 'amendment'] as const) &&
          oneOf(v.channel, ['text', 'phone', 'email', 'in_person'] as const) &&
          validText(v.title) &&
          validText(v.recipient) &&
          money(v.sequence) &&
          v.sequence !== '0' &&
          money(v.totalCents),
      );
      return {
        ...base,
        section,
        customerId,
        contentHash: v.contentHash,
        familyId: v.familyId,
        revisionId: v.revisionId,
        sequence: v.sequence,
        leadId: v.leadId,
        kind: v.kind,
        channel: v.channel,
        title: v.title,
        recipient: v.recipient,
        totalCents: v.totalCents,
      };
    }
    case 'inquiries': {
      check(
        exact(v, [...keys, 'label', 'state', 'followUpAt', 'retained']) &&
          isLeadLabel(v.label) &&
          oneOf(v.state, [
            'new',
            'contacted',
            'awaiting_information',
            'quote_needed',
            'quote_sent',
            'follow_up',
            'won',
            'lost',
          ] as const) &&
          (v.followUpAt === null || instant(v.followUpAt)) &&
          typeof v.retained === 'boolean' &&
          (kind === 'vehicle' || !v.retained),
      );
      return {
        ...base,
        section,
        customerId,
        label: v.label,
        state: v.state,
        followUpAt: v.followUpAt,
        retained: v.retained,
      };
    }
    case 'maintenance': {
      check(
        exact(v, [...keys, 'vehicleId', 'jobId', 'rebooked', 'state', 'dueAt', 'updatedAt']) &&
          optionalId(v.vehicleId) &&
          uuid(customerId) &&
          (kind !== 'vehicle' || v.vehicleId === target) &&
          optionalId(v.jobId) &&
          optionalId(v.rebooked) &&
          instant(v.dueAt) &&
          instant(v.updatedAt) &&
          oneOf(v.state, ['created', 'snoozed', 'completed', 'dismissed'] as const) &&
          (!v.rebooked || v.state === 'snoozed' || v.state === 'completed'),
      );
      return {
        ...base,
        section,
        customerId,
        vehicleId: v.vehicleId,
        jobId: v.jobId,
        rebooked: v.rebooked,
        state: v.state,
        dueAt: v.dueAt,
        updatedAt: v.updatedAt,
      };
    }
  }
}
export type Relationship = ReturnType<typeof item>;
export function relationships(v: unknown, businessId: string, query: RelationshipQuery) {
  check(
    exact(v, ['schemaVersion', 'businessId', 'kind', 'target', 'section', 'timezone', 'items', 'more']) &&
      v.schemaVersion === 1 &&
      uuid(businessId) &&
      v.businessId === businessId &&
      v.kind === query.kind &&
      v.target === query.target &&
      v.section === query.section &&
      typeof v.timezone === 'string' &&
      v.timezone.length > 0 &&
      v.timezone.length <= 128 &&
      Array.isArray(v.items) &&
      v.items.length <= 10 &&
      typeof v.more === 'boolean' &&
      (!v.more || v.items.length === 10),
  );
  new Intl.DateTimeFormat('en-US', { timeZone: v.timezone }).format(0);
  let previous = query.before;
  const seen = new Set<string>();
  const items = v.items.map((record) => {
    const parsed = item(record, query);
    check(earlier(parsed, previous) && !seen.has(parsed.id));
    seen.add(parsed.id);
    previous = parsed;
    return parsed;
  });
  return {
    schemaVersion: 1,
    businessId,
    kind: query.kind,
    target: query.target,
    section: query.section,
    timezone: v.timezone,
    items,
    more: v.more,
  };
}
