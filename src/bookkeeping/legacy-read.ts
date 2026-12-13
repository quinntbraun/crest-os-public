import { customerUuid as uuid, exactCustomerObject as exact } from '../customer/customer-contract.ts';
import { isFinanceCents as cents } from './finance-inclusive-charge.ts';
import { bookDay as day, bookPositive as positive, shortText as text } from './reviewed-book-input.ts';
import { legacyKind, partNumber, requireLegacy as check, type LegacyKind } from './legacy-input.ts';
import { parseLegacyReceipt, checkOriginal, type LegacyReceipt } from './legacy-review.ts';
import { postgresJsonb } from './postgres-jsonb.ts';
import type { BookAttempt } from './reviewed-book-attempt.ts';

export type LegacyPageQuery = Readonly<{
  section: 'history' | 'customers' | 'channels';
  offset: number;
  filter: string;
  effectiveOn: string;
}>;
export type LegacyEntryQuery = Readonly<{ section: 'entry'; id: string; effectiveOn: string }>;
export type LegacyQuery = LegacyPageQuery | LegacyEntryQuery;
export type CustomerOption = { id: string; label: string; archived: boolean };
export type ChannelOption = {
  id: string;
  label: string;
  kind: string;
  effectiveOn: string;
  capacityCents: string | null;
};
export type PaymentRow = {
  id: string;
  label: string;
  rootId: string;
  customerId: string;
  effectiveOn: string;
  reference: string;
  source: string;
  kind: LegacyKind;
  cents: string;
};
export type LegacyPage = Readonly<{
  businessId: string;
  businessOn: string;
  recoveryEpoch: string;
  cutoverId: string | null;
  cutoverOn: string | null;
  request: LegacyPageQuery;
  total: number;
  rows: readonly (CustomerOption | ChannelOption | PaymentRow)[];
}>;
export type PartCapacity = Readonly<{
  part: string;
  remainingCents: string;
  nextCents: string;
  collectableCents: string | null;
  alreadyPaidCents: string | null;
}>;
export type LegacyEntry = Readonly<{
  businessId: string;
  businessOn: string;
  recoveryEpoch: string;
  request: LegacyEntryQuery;
  customer: string;
  receipt: LegacyReceipt;
  original: LegacyReceipt | null;
  capacity: readonly PartCapacity[];
}>;
export type LegacyOutcome = Readonly<{
  state: 'registered' | 'posted' | 'retired' | 'absent' | 'restored' | 'conflict';
  operationId: string;
  id: string;
  eventId: string | null;
}>;
export function parseLegacyQuery(x: unknown): LegacyQuery {
  if (exact(x, ['section', 'id', 'effectiveOn']) && x.section === 'entry' && uuid(x.id) && day(x.effectiveOn))
    return x as LegacyEntryQuery;
  check(
    exact(x, ['section', 'offset', 'filter', 'effectiveOn']) &&
      (x.section === 'customers' || x.section === 'channels' || x.section === 'history') &&
      typeof x.offset === 'number' &&
      Number.isSafeInteger(x.offset) &&
      x.offset >= 0 &&
      x.offset < 1000000000 &&
      x.offset % 25 === 0 &&
      (x.filter === '' || text(x.filter, x.section === 'channels' ? 160 : 200)) &&
      day(x.effectiveOn),
  );
  return x as LegacyPageQuery;
}
const common = ['businessId', 'businessOn', 'recoveryEpoch', 'request'];
function scope(x: Record<string, unknown>, request: LegacyQuery, business: string, epoch: string) {
  check(
    uuid(x.businessId) &&
      x.businessId === business &&
      uuid(x.recoveryEpoch) &&
      x.recoveryEpoch === epoch &&
      day(x.businessOn) &&
      request.effectiveOn <= x.businessOn &&
      postgresJsonb(x.request) === postgresJsonb(request),
  );
}
export function parseLegacyPage(
  x: unknown,
  request: LegacyPageQuery,
  business: string,
  epoch: string,
): LegacyPage {
  check(
    exact(x, [...common, 'total', 'rows', 'cutoverId', 'cutoverOn']) &&
      typeof x.total === 'number' &&
      Number.isSafeInteger(x.total) &&
      x.total >= 0 &&
      Array.isArray(x.rows) &&
      x.rows.length === Math.min(25, Math.max(0, x.total - request.offset)) &&
      (x.cutoverId === null ? x.cutoverOn === null : uuid(x.cutoverId) && day(x.cutoverOn)),
  );
  scope(x, request, business, epoch);
  const ids = new Set<string>();
  for (const value of x.rows as unknown[]) {
    if (request.section === 'history') {
      check(
        exact(value, [
          'id',
          'rootId',
          'customerId',
          'label',
          'kind',
          'effectiveOn',
          'cents',
          'reference',
          'source',
        ]) &&
          uuid(value.rootId) &&
          uuid(value.customerId) &&
          legacyKind(value.kind) &&
          positive(value.cents) &&
          day(value.effectiveOn) &&
          text(value.reference) &&
          text(value.source) &&
          day(x.cutoverOn) &&
          day(x.businessOn) &&
          value.effectiveOn <= x.businessOn &&
          (value.kind === 'register') === (value.rootId === value.id) &&
          (value.kind === 'register') === value.effectiveOn < x.cutoverOn,
      );
    } else if (request.section === 'customers') {
      check(exact(value, ['id', 'label', 'archived']) && typeof value.archived === 'boolean');
    } else {
      check(
        exact(value, ['id', 'label', 'kind', 'effectiveOn', 'capacityCents']) &&
          day(value.effectiveOn) &&
          value.effectiveOn <= request.effectiveOn &&
          (value.kind === 'cash'
            ? typeof value.capacityCents === 'string' && /^(0|-?[1-9][0-9]{0,29})$/.test(value.capacityCents)
            : value.capacityCents === null &&
              (value.kind === 'bank' || value.kind === 'wallet' || value.kind === 'checks')),
      );
    }
    check(uuid(value.id) && !ids.has(value.id) && text(value.label, 1000));
    ids.add(value.id);
  }
  return x as LegacyPage;
}
export function parseLegacyEntry(
  x: unknown,
  request: LegacyEntryQuery,
  business: string,
  epoch: string,
): LegacyEntry {
  check(
    exact(x, [...common, 'customer', 'receipt', 'original', 'capacity']) &&
      text(x.customer, 1000) &&
      Array.isArray(x.capacity),
  );
  scope(x, request, business, epoch);
  const receipt = parseLegacyReceipt(x.receipt, business);
  check(receipt.id === request.id && request.effectiveOn >= receipt.review.cutoverOn);
  const { input } = receipt;
  if (input.kind === 'register')
    check(x.original === null && x.capacity.length === input.detail.parts.length);
  else {
    check(x.capacity.length === 1);
    checkOriginal(parseLegacyReceipt(x.original, business), receipt);
  }
  for (let i = 0; i < x.capacity.length; i++) {
    const row: unknown = x.capacity[i];
    check(
      exact(row, ['part', 'remainingCents', 'nextCents', 'collectableCents', 'alreadyPaidCents']) &&
        partNumber(row.part) &&
        row.part === (input.kind === 'register' ? String(i + 1) : input.detail.part) &&
        cents(row.remainingCents) &&
        cents(row.nextCents) &&
        BigInt(row.nextCents) <= BigInt(row.remainingCents) &&
        (row.nextCents === '0') === (row.remainingCents === '0') &&
        BigInt(row.remainingCents) <= BigInt(input.cents) &&
        (input.kind === 'charge_failure'
          ? cents(row.collectableCents) && cents(row.alreadyPaidCents)
          : row.collectableCents === null && row.alreadyPaidCents === null),
    );
    if (input.kind === 'register' && input.detail.parts[i]!.status !== 'settled')
      check(row.remainingCents === '0');
  }
  return x as LegacyEntry;
}
export function parseLegacyOutcome(x: unknown, ref: BookAttempt): LegacyOutcome {
  check(
    exact(x, ['state', 'operationId', 'id', 'eventId']) &&
      x.id === ref.id &&
      x.operationId === ref.operationId &&
      (x.state === 'posted'
        ? x.eventId === ref.id
        : x.eventId === null &&
          ['registered', 'absent', 'restored', 'retired', 'conflict'].some((s) => x.state === s)),
  );
  return x as LegacyOutcome;
}
