import { customerDate, customerUuid, exactCustomerObject as exact } from '../customer/customer-contract.ts';
import { physicalValue as check, physicalText } from './physical-money-input.ts';
import { isFinanceCents } from './finance-inclusive-charge.ts';

export const registerViews = {
  open: 'In progress',
  held: 'In hand',
  in_transit: 'In transit',
  deposited: 'Awaiting match',
  matched: 'Matched',
  exceptions: 'Problems',
  all: 'All checks',
} as const;
export type RegisterView = keyof typeof registerViews;
export type RegisterQuery = Readonly<{
  view: RegisterView;
  asOf: string | null;
  offset: number;
  customerId: string | null;
  transferId: string | null;
  search: string;
}>;
function view(value: unknown): value is RegisterView {
  return typeof value === 'string' && Object.hasOwn(registerViews, value);
}
function nullableId(id: unknown): id is string | null {
  return id === null || customerUuid(id);
}
const fields = ['view', 'asOf', 'offset', 'customerId', 'transferId', 'search'] as const;
export function registerQuery(value: unknown): RegisterQuery {
  check(
    exact(value, [...fields]) &&
      view(value.view) &&
      (value.asOf === null || (customerDate(value.asOf) && value.asOf >= '1900-01-01')) &&
      typeof value.offset === 'number' &&
      Number.isInteger(value.offset) &&
      value.offset >= 0 &&
      value.offset <= 99999999 &&
      nullableId(value.customerId) &&
      nullableId(value.transferId) &&
      !(value.customerId && value.transferId) &&
      (value.search === '' || physicalText(value.search)),
  );
  return Object.freeze({
    view: value.view,
    asOf: value.asOf,
    offset: value.offset,
    customerId: value.customerId,
    transferId: value.transferId,
    search: value.search,
  });
}
export const instrumentLabels = {
  held: 'In hand',
  in_transit: 'In transit',
  deposited: 'Awaiting statement match',
  matched: 'Statement matched',
  dishonored: 'Dishonored',
  recording_error: 'Corrected entry',
} as const;
type Status = keyof typeof instrumentLabels;
function validStatus(value: unknown): value is Status {
  return typeof value === 'string' && Object.hasOwn(instrumentLabels, value);
}
function listed(view: RegisterView, status: Status) {
  if (view === 'open') return ['held', 'in_transit', 'deposited'].includes(status);
  if (view === 'exceptions') return status === 'dishonored' || status === 'recording_error';
  return view === 'all' || view === status;
}
const rowKeys = [
  'id',
  'source',
  'customerId',
  'accountId',
  'receivedOn',
  'datedOn',
  'payer',
  'bank',
  'number',
  'reference',
  'cents',
  'failedCents',
  'status',
  'lastOn',
  'transferId',
  'legId',
  'bankAccountId',
  'reconciliationId',
];
function parseInstrument(value: unknown, query: RegisterQuery, asOf: string) {
  check(
    exact(value, rowKeys) &&
      customerUuid(value.id) &&
      customerUuid(value.accountId) &&
      nullableId(value.customerId) &&
      (query.customerId === null || value.customerId === query.customerId) &&
      ((value.source === 'receipt' && value.customerId !== null && physicalText(value.bank)) ||
        (value.source === 'opening' && value.customerId === null && value.bank === null)) &&
      physicalText(value.payer, 200) &&
      physicalText(value.number, 200) &&
      physicalText(value.reference, 200) &&
      customerDate(value.receivedOn) &&
      customerDate(value.datedOn) &&
      customerDate(value.lastOn) &&
      value.receivedOn <= value.lastOn &&
      value.lastOn <= asOf &&
      isFinanceCents(value.cents) &&
      value.cents !== '0' &&
      isFinanceCents(value.failedCents) &&
      BigInt(value.failedCents) <= BigInt(value.cents) &&
      validStatus(value.status) &&
      listed(query.view, value.status) &&
      nullableId(value.transferId) &&
      nullableId(value.legId) &&
      nullableId(value.bankAccountId) &&
      nullableId(value.reconciliationId) &&
      (query.transferId === null || value.transferId === query.transferId),
  );
  const { source, status, transferId, legId, bankAccountId, reconciliationId } = value;
  check(
    (status === 'matched') === (reconciliationId !== null) &&
      (status === 'dishonored' || status === 'recording_error') === (value.failedCents !== '0') &&
      (status !== 'recording_error' || value.failedCents === value.cents) &&
      (transferId === null) === (legId === null) &&
      (bankAccountId === null) === (legId === null) &&
      (!['matched', 'deposited', 'in_transit'].includes(status) || transferId !== null),
  );
  return Object.freeze({
    id: value.id,
    source,
    customerId: value.customerId,
    accountId: value.accountId,
    receivedOn: value.receivedOn,
    datedOn: value.datedOn,
    payer: value.payer,
    bank: value.bank,
    number: value.number,
    reference: value.reference,
    cents: value.cents,
    failedCents: value.failedCents,
    status,
    lastOn: value.lastOn,
    transferId,
    legId,
    bankAccountId,
    reconciliationId,
  });
}
export type CheckItem = ReturnType<typeof parseInstrument>;
const pageKeys = [
  'schemaVersion',
  'businessId',
  'recoveryEpoch',
  'request',
  'businessOn',
  'asOf',
  'cashCents',
  'checksCents',
  'inventoryCents',
  'heldCents',
  'inTransitCents',
  'unmatchedCents',
  'rows',
  'hasMore',
];
function control(value: unknown, canBeNegative = false): value is string {
  return (
    typeof value === 'string' &&
    /^(0|-?[1-9][0-9]{0,37})$/.test(value) &&
    (canBeNegative || !value.startsWith('-'))
  );
}
export function parsePhysicalRegister(
  value: unknown,
  businessId: string,
  epoch: string,
  query: RegisterQuery,
) {
  check(
    customerUuid(businessId) &&
      customerUuid(epoch) &&
      exact(value, pageKeys) &&
      value.schemaVersion === 1 &&
      value.businessId === businessId &&
      value.recoveryEpoch === epoch &&
      customerDate(value.businessOn) &&
      customerDate(value.asOf) &&
      value.asOf === (query.asOf ?? value.businessOn) &&
      value.asOf <= value.businessOn &&
      control(value.cashCents, true) &&
      control(value.checksCents, true) &&
      control(value.inventoryCents) &&
      control(value.heldCents) &&
      control(value.inTransitCents) &&
      control(value.unmatchedCents) &&
      BigInt(value.inventoryCents) >= BigInt(value.heldCents) &&
      Array.isArray(value.rows) &&
      value.rows.length <= 50 &&
      typeof value.hasMore === 'boolean' &&
      (!value.hasMore || value.rows.length === 50),
  );
  const echo = registerQuery(value.request);
  check(fields.every((k) => query[k] === echo[k]));
  const { asOf } = value;
  const ids = new Set<string>();
  const rows: CheckItem[] = [];
  let held = 0n,
    inTransit = 0n,
    deposited = 0n;
  for (const raw of value.rows) {
    const item = parseInstrument(raw, echo, asOf),
      prev = rows.at(-1);
    check(
      !ids.has(item.id) &&
        (!prev ||
          prev.receivedOn > item.receivedOn ||
          (prev.receivedOn === item.receivedOn && prev.id < item.id)),
    );
    ids.add(item.id);
    rows.push(item);
    if (item.status === 'held') held += BigInt(item.cents);
    if (item.status === 'in_transit') inTransit += BigInt(item.cents);
    if (item.status === 'deposited') deposited += BigInt(item.cents);
  }
  const complete = echo.offset === 0 && !value.hasMore;
  const matches = (kind: 'held' | 'in_transit' | 'deposited', cents: bigint, total: string) =>
    complete && listed(echo.view, kind) ? cents === BigInt(total) : cents <= BigInt(total);
  check(
    matches('held', held, value.heldCents) &&
      matches('in_transit', inTransit, value.inTransitCents) &&
      matches('deposited', deposited, value.unmatchedCents),
  );
  if (!echo.customerId && !echo.transferId && !echo.search) check(value.heldCents === value.inventoryCents);
  return Object.freeze({
    request: echo,
    asOf,
    businessOn: value.businessOn,
    cashCents: value.cashCents,
    checksCents: value.checksCents,
    inventoryCents: value.inventoryCents,
    heldCents: value.heldCents,
    inTransitCents: value.inTransitCents,
    unmatchedCents: value.unmatchedCents,
    rows: Object.freeze(rows),
    hasMore: value.hasMore,
  });
}
export type PhysicalRegister = ReturnType<typeof parsePhysicalRegister>;
