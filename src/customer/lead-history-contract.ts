import {
  customerVersion as version,
  customerUuid as uuid,
  customerInstant as instant,
  exactCustomerObject as exact,
  requireCustomer as check,
} from './customer-contract.ts';
import { parseLead, leadColumns, leadSourceColumns } from './lead-contract.ts';
import type { Lead } from './lead-contract.ts';
import { manualLeadTargets, parseLeadEvent } from './lead-state-contract.ts';
export function sameLead(a: Lead, b: Lead) {
  return leadColumns.every((k) =>
    k === 'source_snapshot'
      ? a.source_snapshot === null || b.source_snapshot === null
        ? a.source_snapshot === b.source_snapshot
        : leadSourceColumns.every((c) => a.source_snapshot![c] === b.source_snapshot![c])
      : a[k] === b[k],
  );
}
// Called after strict row parsing. Reopen reasons live in immutable state
// events; a lead audit image alone cannot establish the original reason.
export function validateLeadHistoryChange(
  action: unknown,
  before: Lead | null,
  after: Lead,
  commercial?: unknown,
) {
  if (commercial !== undefined) check(action === 'state_change' && before !== null);
  if (before === null) {
    check(
      action === 'create' && after.version === '1' && after.state === 'new' && after.lost_reason === null,
    );
    return;
  }
  check(
    before.id === after.id &&
      before.business_id === after.business_id &&
      BigInt(after.version) === BigInt(before.version) + 1n,
  );
  for (const key of ['created_at', 'created_by', 'origin', 'import_row_id'] as const)
    check(before[key] === after[key]);
  if (action === 'edit') {
    check(before.state === after.state && before.lost_reason === after.lost_reason);
    return;
  }
  check(action === 'state_change');
  if (commercial !== undefined) {
    const source = parseLeadEvent(commercial, after.business_id);
    check(
      (source.quote_send_id !== null || source.acceptance_id !== null) &&
        source.lead_id === after.id &&
        source.lead_version === after.version &&
        source.created_by === after.updated_by &&
        source.operation_id === after.operation_id &&
        source.from_state === before.state &&
        source.to_state === after.state &&
        after.lost_reason === null,
    );
  } else
    check(
      before.state !== after.state &&
        manualLeadTargets.includes(after.state as (typeof manualLeadTargets)[number]) &&
        !(before.state === 'won' && after.state === 'lost'),
    );
  check(
    sameLead(
      {
        ...after,
        state: before.state,
        lost_reason: before.lost_reason,
        version: before.version,
        updated_at: before.updated_at,
        updated_by: before.updated_by,
        operation_id: before.operation_id,
      },
      before,
    ),
  );
}

const historyFields = ['version', 'eventId', 'actorId', 'operationId', 'at', 'action', 'before', 'after'];
const commercialFields = [...historyFields, 'commercial'];
// A single linear check at the two trust boundaries. Never accept a derived
// Won/Quote Sent image without its independently linked source event.
export function parseLeadHistoryPage(
  value: unknown,
  businessId: string,
  request: Readonly<{ leadId: string; afterVersion: string; pageSize: number }>,
) {
  check(
    uuid(businessId) &&
      uuid(request.leadId) &&
      version(request.afterVersion, true) &&
      Number.isSafeInteger(request.pageSize) &&
      request.pageSize >= 1 &&
      request.pageSize <= 20,
  );
  check(
    exact(value, ['schemaVersion', 'businessId', 'lead', 'history', 'hasMore']) &&
      value.schemaVersion === 1 &&
      value.businessId === businessId &&
      Array.isArray(value.history) &&
      value.history.length <= request.pageSize &&
      typeof value.hasMore === 'boolean',
  );
  const lead = parseLead(value.lead, businessId);
  check(lead.id === request.leadId);
  let previous = BigInt(request.afterVersion);
  const current = BigInt(lead.version),
    remaining = current > previous ? current - previous : 0n,
    limit = BigInt(request.pageSize);
  check(
    BigInt(value.history.length) === (remaining > limit ? limit : remaining) &&
      value.hasMore === remaining > limit,
  );
  const ids = new Set<string>();
  let last: Lead | null = null;
  const history = Array.from(value.history, (e: unknown) => {
    check(
      (exact(e, historyFields) || exact(e, commercialFields)) &&
        version(e.version) &&
        uuid(e.eventId) &&
        uuid(e.actorId) &&
        uuid(e.operationId) &&
        instant(e.at),
    );
    check(!ids.has(e.eventId));
    ids.add(e.eventId);
    const before = e.before === null ? null : parseLead(e.before, businessId),
      after = parseLead(e.after, businessId);
    check(
      after.id === lead.id &&
        e.version === after.version &&
        after.operation_id === e.operationId &&
        after.updated_by === e.actorId &&
        BigInt(e.version) === previous + 1n &&
        BigInt(e.version) <= current,
    );
    check((before === null) === (previous === 0n) && (!last || (before !== null && sameLead(last, before))));
    const linked = Object.hasOwn(e, 'commercial');
    check(!linked || e.commercial !== undefined);
    validateLeadHistoryChange(e.action, before, after, e.commercial);
    previous = BigInt(e.version);
    last = after;
    return Object.freeze({
      version: e.version,
      eventId: e.eventId,
      actorId: e.actorId,
      operationId: e.operationId,
      at: e.at,
      action: e.action,
      before,
      after,
      ...(linked ? { commercial: e.commercial } : {}),
    });
  });
  const tail = history.at(-1)?.after;
  check(!tail || previous !== current || sameLead(tail, lead));
  return Object.freeze({
    schemaVersion: 1 as const,
    businessId,
    lead,
    history: Object.freeze(history),
    hasMore: value.hasMore,
  });
}
