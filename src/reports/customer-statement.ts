import { customerDate, customerInstant } from '../customer/customer-contract.ts';
import { exact, optionalId, uuid, note, hash, integer, oneOf } from '../operations/field-values.ts';
import { isFinanceCents as cents } from '../bookkeeping/finance-inclusive-charge.ts';
import { requireFinanceAccount as check } from '../bookkeeping/finance-account-contract.ts';
import { ActivityChanged } from './owner-activity.ts';

export const statementFields = ['kind', 'target', 'section', 'receivableId', 'offset', 'snapshot'] as const;
export const statementPageSize = 10;
const cashTypes = [
  'payment',
  'identified_receipt',
  'service_return',
  'fund_return',
  'tip_return',
  'failure',
  'recredit',
  'settlement',
  'refund_recredit',
  'refund_retry',
] as const;
const entryTypes = ['received', 'applied', 'credited', 'unapplied', 'failed', 'settled'] as const;

export function parseStatementRequest(v: unknown) {
  check(exact(v, statementFields));
  const { kind, target, section, receivableId, offset, snapshot } = v;
  check(
    oneOf(kind, ['customer', 'vehicle'] as const) &&
      uuid(target) &&
      oneOf(section, ['invoices', 'outstanding', 'cash', 'activity'] as const) &&
      (section !== 'cash' || kind === 'customer') &&
      optionalId(receivableId) &&
      (section === 'activity') === (receivableId !== null) &&
      integer(offset, 2147483640, 0) &&
      offset % statementPageSize === 0 &&
      ((snapshot === null && offset === 0) || hash(snapshot)),
  );
  return { kind, target, section, receivableId, offset, snapshot };
}
export type StatementRequest = ReturnType<typeof parseStatementRequest>;
const amount = (s: unknown): s is string => typeof s === 'string' && /^(?:0|[1-9][0-9]{0,38})$/.test(s);
const signed = (s: unknown): s is string =>
  typeof s === 'string' && /^-?[1-9][0-9]{0,18}$/.test(s) && cents(s.replace(/^-/, ''));
const count = (s: unknown): s is string => amount(s) && BigInt(s) <= 2147483647n;
function charge(v: unknown, request: StatementRequest, asOf: string) {
  check(
    exact(v, [
      'origin',
      'id',
      'customerId',
      'invoiceNumber',
      'jobId',
      'issuedOn',
      'dueOn',
      'receivableId',
      'originalCents',
      'creditedCents',
      'allocatedCents',
      'reopenedCents',
      'balanceCents',
    ]),
  );
  const {
    origin,
    id,
    customerId,
    invoiceNumber,
    jobId,
    issuedOn,
    dueOn,
    receivableId,
    originalCents,
    creditedCents,
    allocatedCents,
    reopenedCents,
    balanceCents,
  } = v;
  check(
    oneOf(origin, ['invoice', 'opening', 'legacy_collection_failure'] as const) &&
      uuid(id) &&
      uuid(customerId) &&
      optionalId(jobId) &&
      (request.kind === 'customer' ? request.target === customerId : origin === 'invoice') &&
      customerDate(issuedOn) &&
      (dueOn === null || customerDate(dueOn)) &&
      optionalId(receivableId) &&
      cents(originalCents) &&
      amount(allocatedCents) &&
      cents(creditedCents) &&
      amount(reopenedCents) &&
      (originalCents === '0') === (receivableId === null),
  );
  check(
    invoiceNumber === null ||
      (typeof invoiceNumber === 'string' &&
        /^[A-Za-z0-9][A-Za-z0-9-]{0,79}-[1-9][0-9]{0,18}$/.test(invoiceNumber)),
  );
  check(
    origin === 'legacy_collection_failure' ? jobId === null && invoiceNumber === null && receivableId === id && dueOn !== null :
    origin === 'invoice'
      ? invoiceNumber !== null && jobId !== null && dueOn !== null && dueOn >= issuedOn
      : jobId === null && invoiceNumber === null && receivableId !== null,
  );
  const remaining =
    BigInt(originalCents) - BigInt(allocatedCents) - BigInt(creditedCents) + BigInt(reopenedCents);
  check(
    remaining >= 0n &&
      remaining <= BigInt(originalCents) &&
      BigInt(creditedCents) <= BigInt(originalCents) &&
      BigInt(reopenedCents) <= BigInt(allocatedCents),
  );
  check(balanceCents === null || cents(balanceCents));
  check(
    issuedOn > asOf
      ? balanceCents === null && allocatedCents === '0' && creditedCents === '0' && reopenedCents === '0'
      : balanceCents === remaining.toString(),
  );
  if (request.section === 'outstanding') check(balanceCents !== null && balanceCents !== '0');
  if (request.section === 'activity') check(request.receivableId === receivableId);
  return {
    origin,
    id,
    customerId,
    jobId,
    invoiceNumber,
    issuedOn,
    dueOn,
    receivableId,
    originalCents,
    creditedCents,
    allocatedCents,
    reopenedCents,
    balanceCents,
  };
}
export type CustomerCharge = ReturnType<typeof charge>;
function cash(v: unknown, asOf: string) {
  check(exact(v, ['id', 'on', 'action', 'channel', 'signedCents', 'appliedCents', 'tipCents', 'heldCents']));
  const { id, on, action, channel, signedCents, appliedCents, tipCents, heldCents } = v;
  check(
    uuid(id) &&
      customerDate(on) &&
      on <= asOf &&
      oneOf(action, cashTypes) &&
      signed(signedCents) &&
      (channel === null || note(channel, 200)) &&
      (appliedCents === null || cents(appliedCents)) &&
      (tipCents === null || cents(tipCents)) &&
      (heldCents === null || cents(heldCents)),
  );
  const out = ['service_return', 'fund_return', 'tip_return', 'failure', 'refund_retry'].includes(action);
  check(out === signedCents.startsWith('-'));
  if (action === 'payment') {
    check(
      channel !== null &&
        appliedCents !== null &&
        tipCents !== null &&
        heldCents !== null &&
        BigInt(appliedCents) + BigInt(tipCents) + BigInt(heldCents) === BigInt(signedCents),
    );
  } else {
    check(
      channel === null &&
        appliedCents === null &&
        tipCents === null &&
        heldCents === (action === 'identified_receipt' ? signedCents : null),
    );
  }
  return { id, on, action, channel, signedCents, appliedCents, tipCents, heldCents };
}
export type CustomerMovement = ReturnType<typeof cash>;
function entry(v: unknown, subject: CustomerCharge, asOf: string) {
  check(
    exact(v, [
      'id',
      'on',
      'action',
      'receivableId',
      'paymentId',
      'channel',
      'grossCents',
      'signedCents',
      'sequence',
      'position',
    ]),
  );
  const { id, on, action, receivableId, paymentId, channel, grossCents, signedCents, sequence, position } = v;
  check(
    uuid(id) &&
      customerDate(on) &&
      on >= subject.issuedOn &&
      on <= asOf &&
      oneOf(action, entryTypes) &&
      uuid(receivableId) &&
      receivableId === subject.receivableId &&
      optionalId(paymentId) &&
      (channel === null || note(channel, 200)) &&
      (grossCents === null || cents(grossCents)) &&
      cents(sequence) &&
      sequence !== '0' &&
      integer(position) &&
      signed(signedCents),
  );
  check((action === 'unapplied' || action === 'failed') === BigInt(signedCents) > 0n);
  check(
    action === 'received'
      ? paymentId !== null &&
          channel !== null &&
          grossCents !== null &&
          BigInt(grossCents) >= -BigInt(signedCents)
      : paymentId === null && channel === null && grossCents === null,
  );
  return { id, on, action, receivableId, paymentId, channel, grossCents, signedCents, sequence, position };
}
export type CustomerChargeEvent = ReturnType<typeof entry>;
type Row = CustomerCharge | CustomerChargeEvent | CustomerMovement;
function preceding(left: Row, right: Row) {
  if ('issuedOn' in left && 'issuedOn' in right) {
    return (
      left.issuedOn > right.issuedOn ||
      (left.issuedOn === right.issuedOn &&
        (left.origin < right.origin || (left.origin === right.origin && left.id < right.id)))
    );
  }
  if ('on' in left && 'on' in right) {
    if (left.on !== right.on) return left.on > right.on;
    if ('sequence' in left && 'sequence' in right)
      return (
        BigInt(left.sequence) > BigInt(right.sequence) ||
        (left.sequence === right.sequence && left.position > right.position)
      );
    return left.action < right.action || (left.action === right.action && left.id < right.id);
  }
  return false;
}
function asOfDate(instant: string, zone: string) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: zone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date(instant));
  return ['year', 'month', 'day'].map((name) => parts.find((p) => p.type === name)?.value).join('-');
}

export function parseCustomerStatement(v: unknown, business: string, request: StatementRequest) {
  if (exact(v, ['changed']) && v.changed === true) throw new ActivityChanged();
  check(
    exact(v, [
      'version',
      'businessId',
      'currency',
      'timeZone',
      'asOf',
      'observedAt',
      'openingIncluded',
      'outstandingCents',
      'overdueCents',
      'heldCents',
      'openCount',
      'chargeCount',
      'charge',
      'totalRows',
      'rows',
      ...statementFields,
    ]),
  );
  const {
    timeZone,
    asOf,
    observedAt,
    openingIncluded,
    outstandingCents,
    overdueCents,
    heldCents,
    openCount,
    chargeCount,
    snapshot,
    totalRows,
  } = v;
  const { section, kind, offset } = request;
  check(
    v.version === 1 &&
      v.businessId === business &&
      uuid(business) &&
      v.currency === 'USD' &&
      v.kind === kind &&
      v.target === request.target &&
      v.section === section &&
      v.receivableId === request.receivableId &&
      v.offset === offset &&
      hash(snapshot) &&
      (!request.snapshot || snapshot === request.snapshot) &&
      customerInstant(observedAt) &&
      customerDate(asOf) &&
      note(timeZone, 80) &&
      asOfDate(observedAt, timeZone) === asOf &&
      typeof openingIncluded === 'boolean' &&
      amount(outstandingCents) &&
      amount(overdueCents) &&
      BigInt(overdueCents) <= BigInt(outstandingCents) &&
      (heldCents === null || amount(heldCents)) &&
      (kind === 'customer') === (heldCents !== null) &&
      count(chargeCount) &&
      count(openCount) &&
      Number(openCount) <= Number(chargeCount) &&
      (openCount === '0') === (outstandingCents === '0') &&
      count(totalRows) &&
      Array.isArray(v.rows) &&
      (offset === 0 || offset < Number(totalRows)) &&
      v.rows.length === Math.min(Number(totalRows) - offset, statementPageSize),
  );
  if (section === 'invoices') check(totalRows === chargeCount);
  if (section === 'outstanding') check(totalRows === openCount);
  if (section !== 'activity') check(v.charge === null);
  const selected = section === 'activity' ? charge(v.charge, request, asOf) : null;
  const rows: Row[] = [],
    seen = new Set<string>();
  let due = 0n,
    late = 0n,
    open = 0,
    applied = 0n,
    reopened = 0n,
    credited = 0n;
  for (const data of v.rows) {
    const row = selected
      ? entry(data, selected, asOf)
      : section === 'cash'
        ? cash(data, asOf)
        : charge(data, request, asOf);
    const identity = ('origin' in row ? row.origin : row.action) + row.id;
    const previous = rows.at(-1);
    check((!previous || preceding(previous, row)) && !seen.has(identity));
    seen.add(identity);
    if ('issuedOn' in row) {
      check(row.origin === 'invoice' || openingIncluded);
      const balance = BigInt(row.balanceCents ?? '0');
      if (balance > 0n) open += 1;
      due += balance;
      if (row.dueOn && row.dueOn < asOf) late += balance;
    } else if ('sequence' in row) {
      if (row.action === 'credited') credited -= BigInt(row.signedCents);
      else if (BigInt(row.signedCents) > 0n) reopened += BigInt(row.signedCents);
      else applied -= BigInt(row.signedCents);
    }
    rows.push(row);
  }
  const entire = Number(totalRows) === rows.length;
  if (section === 'invoices' || section === 'outstanding') {
    check(due <= BigInt(outstandingCents) && late <= BigInt(overdueCents) && open <= Number(openCount));
    if (entire)
      check(due === BigInt(outstandingCents) && late === BigInt(overdueCents) && open === Number(openCount));
  }
  if (selected) {
    check(
      applied <= BigInt(selected.allocatedCents) &&
        reopened <= BigInt(selected.reopenedCents) &&
        credited <= BigInt(selected.creditedCents),
    );
    if (entire)
      check(
        applied === BigInt(selected.allocatedCents) &&
          reopened === BigInt(selected.reopenedCents) &&
          credited === BigInt(selected.creditedCents),
      );
  }
  return {
    ...request,
    version: 1 as const,
    businessId: business,
    currency: 'USD' as const,
    timeZone,
    asOf,
    observedAt,
    openingIncluded,
    outstandingCents,
    overdueCents,
    heldCents,
    openCount,
    chargeCount,
    snapshot,
    totalRows,
    charge: selected,
    rows,
  };
}
export type CustomerStatement = ReturnType<typeof parseCustomerStatement>;
