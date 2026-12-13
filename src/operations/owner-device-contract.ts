import { check, exact, hash, instant, integer, micros, oneOf, uuid } from './field-values.ts';

export const reductionFields = ['operationId', 'epoch', 'selection', 'reference'] as const;
export function deviceReduction(v: unknown) {
  check(
    exact(v, reductionFields) &&
      uuid(v.operationId) &&
      uuid(v.epoch) &&
      oneOf(v.selection, ['device', 'all']) &&
      hash(v.reference),
  );
  return { operationId: v.operationId, epoch: v.epoch, selection: v.selection, reference: v.reference };
}
export type DeviceReduction = ReturnType<typeof deviceReduction>;
export function devicePage(v: unknown, businessId: string, after: string | null) {
  check(
    exact(v, [
      'schemaVersion',
      'businessId',
      'observedAt',
      'recentUntil',
      'groupKey',
      'currentCount',
      'more',
      'items',
    ]) &&
      v.schemaVersion === 1 &&
      uuid(businessId) &&
      v.businessId === businessId &&
      instant(v.observedAt) &&
      instant(v.recentUntil) &&
      hash(v.groupKey) &&
      integer(v.currentCount) &&
      typeof v.more === 'boolean' &&
      Array.isArray(v.items) &&
      integer(v.items.length, 12) &&
      v.currentCount >= v.items.length + (after === null ? 0 : 1) + (v.more ? 1 : 0) &&
      (after === null ? v.more === v.currentCount > 12 : hash(after)) &&
      (!v.more || v.items.length === 12) &&
      (after !== null || v.items.length === Math.min(12, v.currentCount)),
  );
  const observed = micros(v.observedAt);
  const ids = new Set<string | null>([after]);
  const items = v.items.map((item: unknown, index) => {
    check(
      exact(item, ['reference', 'current', 'trusted', 'signedIn', 'lastActive', 'expires']) &&
        hash(item.reference) &&
        !ids.has(item.reference) &&
        item.reference !== v.groupKey &&
        typeof item.trusted === 'boolean' &&
        item.current === (index === 0 && after === null) &&
        instant(item.signedIn) &&
        instant(item.lastActive) &&
        instant(item.expires) &&
        micros(item.signedIn) <= observed &&
        micros(item.lastActive) <= observed &&
        micros(item.expires) > observed,
    );
    ids.add(item.reference);
    return {
      reference: item.reference,
      current: item.current,
      trusted: item.trusted,
      signedIn: item.signedIn,
      lastActive: item.lastActive,
      expires: item.expires,
    };
  });
  return {
    schemaVersion: 1,
    businessId,
    observedAt: v.observedAt,
    recentUntil: v.recentUntil,
    groupKey: v.groupKey,
    currentCount: v.currentCount,
    more: v.more,
    items,
  } as const;
}
export type DevicePage = ReturnType<typeof devicePage>;
export type Device = DevicePage['items'][number];
export function deviceReceipt(v: unknown, businessId: string, request: DeviceReduction) {
  check(
    exact(v, [
      'schemaVersion',
      'businessId',
      'operationId',
      'selection',
      'reference',
      'revoked',
      'stopped',
    ]) &&
      v.schemaVersion === 1 &&
      v.businessId === businessId &&
      v.operationId === request.operationId &&
      v.selection === request.selection &&
      v.reference === request.reference &&
      integer(v.revoked) &&
      integer(v.stopped, v.revoked, 0) &&
      (request.selection === 'all' || v.revoked === 1),
  );
  return {
    schemaVersion: 1,
    businessId,
    operationId: request.operationId,
    selection: request.selection,
    reference: request.reference,
    revoked: v.revoked,
    stopped: v.stopped,
  } as const;
}
