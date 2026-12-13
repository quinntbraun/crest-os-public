import { check, instant, integer, optionalId, uuid, micros, exact, note } from './field-values.ts';

const ranks = {
  return_required: 0,
  awaiting_return: 1,
  awaiting_collection: 1,
  travelling: 2,
  in_progress: 3,
  paused: 3,
  held: 4,
} as const;
type Status = keyof typeof ranks;
function isStatus(v: unknown): v is Status {
  return typeof v === 'string' && Object.hasOwn(ranks, v);
}
export type LiveCursor = { priority: number; started: string; id: string };
function cursor(v: Record<string, unknown>): LiveCursor {
  const { priority, started, id } = v;
  check(integer(priority, 4, 0) && instant(started) && uuid(id));
  return { priority, started, id };
}
export function liveAfter(v: unknown) {
  check(exact(v, ['after']));
  if (v.after === null) return null;
  check(exact(v.after, ['priority', 'started', 'id']));
  return cursor(v.after);
}
function later(item: LiveCursor, prior: LiveCursor) {
  if (item.priority !== prior.priority) return item.priority > prior.priority;
  const dt = micros(item.started) - micros(prior.started);
  return dt > 0n || (dt === 0n && item.id > prior.id);
}
function label(s: unknown): s is string {
  return typeof s === 'string' && !!s.trim() && [...s].length <= 512 && !/[\p{Cc}\ud800-\udfff]/u.test(s);
}
export function liveBoard(v: unknown, business: string, after: LiveCursor | null) {
  check(exact(v, ['businessId', 'timeZone', 'more', 'observedAt', 'items']));
  const { timeZone, more, observedAt } = v;
  check(
    uuid(business) &&
      v.businessId === business &&
      note(timeZone, 80) &&
      typeof more === 'boolean' &&
      instant(observedAt) &&
      Array.isArray(v.items) &&
      v.items.length <= 6 &&
      (!more || v.items.length === 6),
  );
  new Intl.DateTimeFormat('en-US', { timeZone });
  let last = after;
  const seen = new Set<string>();
  const items = v.items.map((row: unknown) => {
    check(exact(row, ['id', 'priority', 'started', 'jobId', 'customerId', 'customer', 'vehicle', 'status']));
    const { jobId, customerId, customer, vehicle, status } = row;
    const next = cursor(row);
    check(
      isStatus(status) &&
        ranks[status] === next.priority &&
        optionalId(jobId) &&
        optionalId(customerId) &&
        (jobId !== null || status === 'travelling') &&
        (jobId === null) === (customerId === null) &&
        (customer === null || label(customer)) &&
        (customer === null) === (customerId === null) &&
        (vehicle === null || label(vehicle)) &&
        (vehicle === null) === (next.priority === 2 || next.priority === 3) &&
        (next.priority !== 3 || jobId === next.id) &&
        (!last || later(next, last)),
    );
    const key = next.priority + '/' + next.id;
    check(!seen.has(key));
    seen.add(key);
    last = next;
    return { ...next, status, customer, customerId, vehicle, jobId };
  });
  return { businessId: business, timeZone, more, observedAt, items };
}
export type LiveBoard = ReturnType<typeof liveBoard>;
